import assert from 'node:assert/strict';
import test from 'node:test';

import { createSpeechBuffer, recordingFilename } from './speech-capture';
import {
  compactHistory,
  readAgentResult,
  readVoiceResponse,
  voiceResponse,
} from './voice-turn';

test('mobile speech preserves duration, chunk boundaries and the correct container name', async () => {
  assert.equal(recordingFilename('audio/wav'), 'speech.wav');
  assert.equal(recordingFilename('audio/webm;codecs=opus'), 'speech.webm');
  assert.equal(recordingFilename('audio/mp4'), 'speech.mp4');
  for (const source of [8000, 16000, 44100, 48000]) {
    const samples = Float32Array.from({ length: source }, (_, i) =>
      Math.sin((2 * Math.PI * 440 * i) / source)
    );
    const one = createSpeechBuffer(source);
    one.push(samples);
    const split = createSpeechBuffer(source);
    for (let i = 0; i < source; i += 1024)
      split.push(samples.subarray(i, i + 1024));
    const output = await split.wav().arrayBuffer();
    assert.deepEqual(output, await one.wav().arrayBuffer());
    const rate = Math.min(source, 16000);
    assert.equal(output.byteLength, 44 + 2 * rate);
    assert.equal(new DataView(output).getUint32(24, true), rate);
    split.clear();
    assert.equal(split.wav().size, 44);
  }
});

test('speech resampling keeps speech-band energy and attenuates folded high frequencies', async () => {
  async function rms(hz: number) {
    const buffer = createSpeechBuffer(48000);
    buffer.push(
      Float32Array.from(
        { length: 48000 },
        (_, i) => Math.sin((2 * Math.PI * hz * i) / 48000) * 0.5
      )
    );
    const samples = new Int16Array(await buffer.wav().arrayBuffer(), 44).slice(
      64
    );
    return (
      Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length) /
      32768
    );
  }
  assert.ok((await rms(1000)) > 0.33);
  assert.ok((await rms(12000)) < 0.01);
});

test('transcript is available before the tutor resolves, with only one turn', async () => {
  let resolve!: (result: { reply: string }) => void;
  let count = 0;
  const response = voiceResponse(
    '你好',
    () => {
      count++;
      return new Promise((r) => {
        resolve = r;
      });
    },
    'failed'
  );
  const first = await readVoiceResponse(response);
  assert.equal(first.text, '你好');
  resolve({ reply: 'Hello!' });
  assert.deepEqual(await first.reply, { reply: 'Hello!' });
  assert.equal(count, 1);
});

test('preview and empty audio responses never request a tutor reply', async () => {
  for (const text of ['Hello', ''])
    assert.deepEqual(await readVoiceResponse(Response.json({ text })), {
      text,
    });
});

test('UTF-8 fragments and coalesced frames preserve quota status', async () => {
  const bytes = new TextEncoder().encode(
    '{"text":"你好吗？"}\n{"error":"额度不足","code":"quota"}\n'
  );
  for (const chunk of [1, bytes.length]) {
    const response = new Response(
      new ReadableStream({
        start(c) {
          for (let i = 0; i < bytes.length; i += chunk)
            c.enqueue(bytes.subarray(i, i + chunk));
          c.close();
        },
      }),
      { headers: { 'content-type': 'application/x-ndjson' } }
    );
    const result = await readVoiceResponse(response);
    assert.equal(result.text, '你好吗？');
    assert.equal((await result.reply)?.code, 'quota');
  }
});

test('a lost reply preserves the transcript, without an implicit second turn', async () => {
  const response = new Response('{"text":"keep me"}\n{"reply":', {
    headers: { 'content-type': 'application/x-ndjson' },
  });
  const result = await readVoiceResponse(response);
  assert.equal(result.text, 'keep me');
  await assert.rejects(result.reply!, /Interrupted/);
  const failed = await readVoiceResponse(
    voiceResponse(
      'keep me',
      async () => {
        throw Error('upstream failure');
      },
      'retry'
    )
  );
  assert.deepEqual(await failed.reply, { error: 'retry' });
});

test('mobile chat sends only the bounded dialogue without hints or internal messages', () => {
  const history = compactHistory([
    ...Array.from({ length: 103 }, (_, i) => ({
      role: 'user' as const,
      content: String(i),
    })),
    { role: 'system', content: 'excluded' },
    {
      role: 'assistant',
      content: 'text',
      suggestion: { hint: 'x', primary: 'y', formal: '', interesting: '' },
    },
  ]);
  assert.equal(history.length, 100);
  assert.equal(history[0].content, '4');
  assert.deepEqual(history.at(-1), { role: 'assistant', content: 'text' });
});

test('invalid tutor frames cannot become a fabricated fallback answer', async () => {
  const response = new Response('{"text":"hi"}\n{}\n', {
    headers: { 'content-type': 'application/x-ndjson' },
  });
  const result = await readVoiceResponse(response);
  await assert.rejects(result.reply!, /Invalid tutor response/);
});

test('one tutor line arrives before suggestions and completion, even if a provider repeats it', async () => {
  const transcript = 'What time is it?';
  const line = 'It is noon.';
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const spoken: string[] = [];
  const result = await readVoiceResponse(
    voiceResponse(
      transcript,
      async (onLine) => {
        onLine(line);
        onLine('Duplicate');
        await gate;
        return { reply: line, raw: { sample_reply: 'Thank you.' } };
      },
      'interrupted'
    ),
    (value) => {
      spoken.push(value);
      release();
    }
  );
  assert.equal(result.text, transcript);
  assert.equal((await result.reply)?.reply, line);
  assert.deepEqual(spoken, [line]);
});

test('only the dialogue is forwarded, never guidance or grading from the agent', async () => {
  const frames = [
    { line: 'こんにちは！' },
    {
      result: {
        assistant_message: 'こんにちは！',
        coach_hint: 'Your turn',
        task_passed: true,
      },
    },
  ];
  const bytes = new TextEncoder().encode(
    frames.map((value) => JSON.stringify(value) + '\n').join('')
  );
  const response = new Response(
    new ReadableStream({
      start(c) {
        for (const b of bytes) c.enqueue(Uint8Array.of(b));
        c.close();
      },
    })
  );
  const lines: string[] = [];
  const final = await readAgentResult(response, (line) => lines.push(line));
  assert.deepEqual(lines, ['こんにちは！']);
  assert.equal(final.task_passed, true);
});

test('an interrupted feedback stream keeps the spoken line and never runs a second tutor request', async () => {
  const lines: string[] = [];
  const result = await readVoiceResponse(
    new Response('{"text":"Hello"}\n{"line":"Hi!"}\n', {
      headers: { 'content-type': 'application/x-ndjson' },
    }),
    (text) => lines.push(text)
  );
  await assert.rejects(result.reply!, /Interrupted/);
  assert.deepEqual(lines, ['Hi!']);
});

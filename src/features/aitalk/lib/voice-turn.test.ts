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

test('hands-free delivers the first audio before grading and does not block grades on playback', async () => {
  let audio!: Response;
  let endGrade!: () => void;
  const grade = new Promise<void>((resolve) => {
    endGrade = resolve;
  });
  let writer!: ReadableStreamDefaultController<Uint8Array>;
  let announced!: () => void;
  const ready = new Promise<void>((resolve) => {
    announced = resolve;
  });
  const lines: string[] = [];
  const turn = await readVoiceResponse(
    voiceResponse(
      'Hi',
      async (send) => {
        send('Hello');
        send('No repeats');
        await grade;
        return { reply: 'Hello' };
      },
      'failed',
      async (line) => {
        lines.push(line);
        return new Response(
          new ReadableStream({
            start(controller) {
              writer = controller;
            },
          })
        );
      }
    ),
    (_, response) => {
      audio = response!;
      announced();
    }
  );
  await ready;
  const reader = audio.body!.getReader();
  const packet = Uint8Array.of(0, 255, 128, 45);
  writer.enqueue(packet);
  assert.deepEqual((await reader.read()).value, packet);
  endGrade();
  assert.deepEqual(await turn.reply, { reply: 'Hello' });
  const large = Uint8Array.from({ length: 70000 }, (_, i) => i % 256);
  writer.enqueue(large);
  writer.close();
  const rest: number[] = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    rest.push(...value);
  }
  assert.deepEqual(Uint8Array.from(rest), large);
  assert.deepEqual(lines, ['Hello']);
});

test('stopping or losing inline audio never drops the grade or requests a second reply', async () => {
  for (const mode of ['stop', 'failed', 'complete']) {
    let bytes: Promise<ArrayBuffer> | undefined;
    let calls = 0;
    const turn = await readVoiceResponse(
      voiceResponse(
        '你好',
        async (send) => {
          send('Hello');
          return { reply: 'Hello' };
        },
        'failed',
        async () => {
          calls++;
          if (mode === 'failed') throw new Error('offline');
          return new Response(Uint8Array.of(1, 2));
        }
      ),
      (_, response) => {
        if (mode === 'stop') void response!.body!.cancel();
        else bytes = response!.arrayBuffer();
      }
    );
    assert.equal((await turn.reply)?.reply, 'Hello');
    if (mode === 'failed') await assert.rejects(bytes!, /unavailable/);
    if (mode === 'complete') assert.equal((await bytes!).byteLength, 2);
    assert.equal(calls, 1);
  }
});

test('quota failures never synthesize audio', async () => {
  let calls = 0;
  const turn = await readVoiceResponse(
    voiceResponse(
      'hello',
      async () => ({ error: 'limit', code: 'quota' }),
      'failed',
      async () => {
        calls++;
        return new Response('unexpected');
      }
    )
  );
  assert.equal((await turn.reply)?.code, 'quota');
  assert.equal(calls, 0);
});

test('a repeated tutor line uses the normal browser cache path', async () => {
  let syntheses = 0;
  const lines: string[] = [];
  const result = await readVoiceResponse(
    voiceResponse(
      'again',
      async (send) => {
        send('Hello');
        return { reply: 'Hello' };
      },
      'failed',
      async () => {
        syntheses++;
        return new Response('unexpected');
      },
      [{ role: 'assistant', content: 'Hello' }]
    ),
    (line, audio) => {
      assert.equal(audio, undefined);
      lines.push(line);
    }
  );
  assert.equal((await result.reply)?.reply, 'Hello');
  assert.deepEqual(lines, ['Hello']);
  assert.equal(syntheses, 0);
});

test('binary speech preserves large MP3 chunks and does not interpret embedded JSON', async () => {
  const bytes = Uint8Array.from({ length: 30001 }, (_, i) => i % 256);
  const finished = Promise.withResolvers<void>();
  const response = voiceResponse(
    'hello',
    async (line) => {
      line('Welcome!');
      return { reply: 'Welcome!' };
    },
    'failed',
    async () => new Response(bytes),
    [],
    { binary: true, onFinish: () => finished.resolve() }
  );
  let output!: Promise<ArrayBuffer>;
  const { reply } = await readVoiceResponse(response, (_, audio) => {
    output = audio!.arrayBuffer();
  });
  assert.equal((await reply)?.reply, 'Welcome!');
  assert.deepEqual(new Uint8Array(await output), bytes);
  await finished.promise;
});

test('an aborted turn releases idle speech connections once', async () => {
  const reply = Promise.withResolvers<{ reply: string }>();
  let count = 0;
  const response = voiceResponse(
    'hello',
    () => reply.promise,
    'failed',
    undefined,
    [],
    { onFinish: () => count++ }
  );
  await response.body!.cancel();
  reply.resolve({ reply: 'late' });
  await new Promise((r) => setImmediate(r));
  assert.equal(count, 1);
});

test('cached lines skip synthesis and release the prepared connection', async () => {
  let count = 0;
  const response = voiceResponse(
    'test',
    async (onLine) => {
      onLine('Hello');
      return { reply: 'Hello' };
    },
    'failed',
    async () => assert.fail(),
    [{ role: 'assistant', content: 'Hello' }],
    { onFinish: () => count++ }
  );
  await response.text();
  assert.equal(count, 1);
});
test('standby playback delivers small packets with a bounded startup hint', async () => {
  const bytes = Uint8Array.from({ length: 10000 }, (_, i) => i % 256);
  const result = voiceResponse(
    'coffee',
    async (send) => {
      send('Hello');
      return { reply: 'Hello' };
    },
    'failed',
    async () => new Response(bytes),
    [],
    { binary: true, standby: true }
  );
  let playback!: Response;
  const { reply } = await readVoiceResponse(result, (_, audio) => {
    playback = audio!;
  });
  assert.equal((await reply)?.reply, 'Hello');
  assert.equal(playback.headers.get('X-Aitalk-Buffer'), 'standby');
  const reader = playback.body!.getReader();
  const received: number[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    assert.ok(value.length <= 1536);
    received.push(...value);
  }
  assert.deepEqual(Uint8Array.from(received), bytes);
});

test('socket startup splits a coalesced response without losing bytes or delaying grading', async () => {
  const bytes = Uint8Array.from({ length: 31000 }, (_, i) => i % 256);
  const response = voiceResponse(
    'tea',
    async (send) => {
      send('Hot?');
      return { reply: 'Hot?' };
    },
    'failed',
    async () => new Response(bytes),
    [],
    { binary: true }
  );
  let audio!: Response;
  const { reply } = await readVoiceResponse(response, (_, clip) => {
    audio = clip!;
  });
  assert.equal((await reply)?.reply, 'Hot?');
  const reader = audio.body!.getReader();
  const received: number[] = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    assert.ok(value.length <= (received.length < 8192 ? 1536 : 12288));
    received.push(...value);
  }
  assert.deepEqual(Uint8Array.from(received), bytes);
});

test('binary audio end includes only bounded timings, without extra frames', async () => {
  for (const first of [15, -1, 50, 'secret']) {
    const durations = { setup: 3, first, line: 30, private: 'hidden' };
    const response = voiceResponse(
      'Hello',
      async (onLine) => {
        const agent = new Response(
          JSON.stringify({ line: 'Hi', durations }) +
            '\n{"result":{"reply":"Hi"}}\n'
        );
        return readAgentResult(agent, onLine);
      },
      'failed',
      async () =>
        new Response(Uint8Array.of(255, 243), {
          headers: { 'X-Aitalk-Input': '2' },
        }),
      [],
      { binary: true }
    );
    const reader = response.body!.getReader();
    const packets = [];
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      packets.push(
        value[0] === 0 ? 'mp3' : JSON.parse(new TextDecoder().decode(value))
      );
    }
    assert.equal(packets.length, 5);
    const { times } = packets.find((v) => v.audioEnd === true);
    assert.equal(times.input, 2);
    assert.ok(times.audio >= 0 && times.line >= 0);
    assert.deepEqual(
      times.model,
      first === 15 ? { setup: 3, first, line: 30 } : undefined
    );
  }
});

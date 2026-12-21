import assert from 'node:assert/strict';
import test from 'node:test';

import { packVoice } from './voice-framing';
import {
  EarlyVoiceReader,
  recoverVoice,
  VoiceRecovery,
} from './voice-recovery';
import { readVoiceResponse, voiceResponse } from './voice-turn';

const mp3 = Uint8Array.from({ length: 15000 }, (_, i) => i % 256);
function create() {
  return new VoiceRecovery(
    packVoice(
      voiceResponse(
        'tea',
        async (send) => {
          send('Hot?');
          return { reply: 'Hot?' };
        },
        'failed',
        async () => new Response(mp3),
        [],
        { standby: true, binary: true }
      )
    )
  );
}
for (const cut of [0, 2, 59, 2134, -1, -4, -20]) {
  test(
    'resume a severed response at a whole packet boundary ' + cut,
    async (t) => {
      const window = create();
      const initial = window.initial();
      const bytes = new Uint8Array(await initial.arrayBuffer());
      const clipped = new Response(bytes.slice(0, cut), {
        headers: initial.headers,
      });
      const resume = t.mock.fn(async (n: number) => window.resume(n)!);
      const response = recoverVoice(
        clipped,
        new AbortController().signal,
        resume
      );
      let clip!: Promise<ArrayBuffer>;
      const once = t.mock.fn((_: string, a?: Response) => {
        clip = a!.arrayBuffer();
      });
      const result = await readVoiceResponse(response, once);
      assert.equal(result.text, 'tea');
      assert.equal((await result.reply)?.reply, 'Hot?');
      assert.deepEqual(new Uint8Array(await clip), mp3);
      assert.equal(once.mock.callCount(), 1);
      assert.equal(resume.mock.callCount(), 1);
      assert.equal(window.resume(0), undefined);
    }
  );
}

test('the live source continues after the first client disconnects', async () => {
  let writer!: ReadableStreamDefaultController<Uint8Array>;
  const source = new ReadableStream<Uint8Array>({
    start(c) {
      writer = c;
    },
  });
  const window = new VoiceRecovery(packVoice(new Response(source)));
  const initial = window.initial().body!.getReader();
  writer.enqueue(Uint8Array.of(1));
  await initial.read();
  await initial.cancel();
  for (const i of [-1, 2, 0.5, NaN]) assert.equal(window.resume(i), undefined);
  const next = window.resume(1)!;
  writer.enqueue(Uint8Array.of(2));
  writer.close();
  assert.deepEqual(
    new Uint8Array(await next.arrayBuffer()),
    Uint8Array.of(0, 0, 0, 1, 2)
  );
});
test('normal delivery never resumes, expired offsets fail closed', async (t) => {
  const signal = new AbortController().signal;
  const window = create();
  const req = t.mock.fn(async () => new Response(null, { status: 410 }));
  const original = window.initial();
  await recoverVoice(original, signal, req).arrayBuffer();
  assert.equal(req.mock.callCount(), 0);
  await assert.rejects(
    recoverVoice(
      new Response(new Uint8Array(), { headers: original.headers }),
      signal,
      req
    ).arrayBuffer(),
    /unavailable/
  );
  assert.equal(req.mock.callCount(), 1);
});
test('abort prevents reattachment and oversized responses stream without retention', async (t) => {
  const abort = new AbortController();
  const window = create();
  const req = t.mock.fn(async () => window.resume(0)!);
  abort.abort();
  await assert.rejects(
    recoverVoice(window.initial(), abort.signal, req).text(),
    { name: 'AbortError' }
  );
  assert.equal(req.mock.callCount(), 0);
  const large = new VoiceRecovery(
    packVoice(new Response(new Uint8Array(600000)))
  );
  assert.equal((await large.initial().arrayBuffer()).byteLength, 600004);
  assert.equal(large.resume(0), undefined);
});
test('a synthesis failure is never mistaken for a recoverable transport cut', async (t) => {
  const original = new VoiceRecovery(
    packVoice(
      voiceResponse(
        'tea',
        async (send) => {
          send('Hot?');
          return { reply: 'Hot?' };
        },
        'failed',
        async () => new Response(null, { status: 429 }),
        [],
        { standby: true, binary: true }
      )
    )
  );
  const req = t.mock.fn(async () => original.resume(0)!);
  const response = recoverVoice(
    original.initial(),
    new AbortController().signal,
    req
  );
  let clip!: Promise<ArrayBuffer>;
  const result = await readVoiceResponse(response, (_, audio) => {
    clip = audio!.arrayBuffer();
  });
  assert.equal((await result.reply)?.reply, 'Hot?');
  await assert.rejects(clip, /unavailable/);
  assert.equal(req.mock.callCount(), 0);
});

test('one extra header reader can disconnect without spending the audio recovery window', async () => {
  const window = create();
  const initial = window.initial();
  const join = window.join()!;
  assert.equal(join.headers.get('X-Aitalk-From'), '0');
  assert.equal(window.join(), undefined);
  await initial.body!.cancel();
  const packets = await join.arrayBuffer();
  const resumed = window.resume(0)!;
  assert.deepEqual(await resumed.arrayBuffer(), packets);
  assert.equal(window.join(), undefined);
  assert.equal(window.resume(0), undefined);
});

test('a resumed or oversized turn cannot open a new reader at zero', async () => {
  const window = create();
  const response = window.resume(0)!;
  assert.equal(window.join(), undefined);
  await response.body!.cancel();
  const large = new VoiceRecovery(
    packVoice(new Response(new Uint8Array(600000)))
  );
  await large.drained;
  assert.equal(large.join(), undefined);
});

test('a reader that arrives before the upload gets the same stream and can still resume', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const gate = new EarlyVoiceReader();
  const first = gate.wait()!;
  assert.equal(gate.wait(), undefined);
  t.mock.timers.tick(2399);
  const window = create();
  gate.release(window);
  const joined = (await first)!;
  assert.equal(window.join(), undefined);
  assert.deepEqual(
    await joined.arrayBuffer(),
    await window.initial().arrayBuffer()
  );
  assert.ok(window.resume(0));
});
for (const stop of [false, true])
  test(
    'an early read never consumes a later response after timeout or cancellation ' +
      stop,
    async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const gate = new EarlyVoiceReader();
      const first = gate.wait()!;
      if (stop) gate.release();
      else t.mock.timers.tick(2400);
      assert.equal(await first, undefined);
      const window = create();
      gate.release(window);
      assert.ok(window.join());
    }
  );

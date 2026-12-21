import assert from 'node:assert/strict';
import test from 'node:test';

import { createSpeechAuthorization, startLiveSpeech } from './live-speech';

type Open = NonNullable<Parameters<typeof startLiveSpeech>[4]>;
async function setup(language = 'en-US') {
  const events = {} as Parameters<Open>[3];
  const captions: string[] = [];
  const writes: ArrayBuffer[] = [];
  const controller = new AbortController();
  const calls: string[] = [];
  const live = startLiveSpeech(
    language,
    createSpeechAuthorization(),
    controller.signal,
    (text) => captions.push(text),
    async (_, __, ___, callbacks) => {
      Object.assign(events, callbacks);
      return {
        write(data) {
          writes.push(data);
        },
        end() {
          calls.push('end');
        },
        dispose() {
          calls.push('dispose');
        },
      };
    }
  );
  await Promise.resolve();
  return { events, captions, writes, controller, live, calls };
}

test('no audio leaves before speech, then mono little endian PCM includes the onset', async () => {
  const { live, writes, events, calls } = await setup();
  for (let i = 0; i < 20; i++) live.write(new Float32Array(1600));
  assert.equal(writes.length, 0);
  live.heard();
  assert.equal(writes.length, 10);
  live.write(Float32Array.from([-1, 0, 1]));
  assert.deepEqual(
    [...new Uint8Array(writes.at(-1)!)],
    [0, 128, 0, 0, 255, 127]
  );
  events.final('Yes.');
  const result = live.finish();
  assert.deepEqual(calls, ['end']);
  events.ended();
  events.ended();
  assert.equal(await result, 'Yes.');
  assert.deepEqual(calls, ['end', 'dispose']);
});

test('interim captions are replaced and multiple confirmed phrases are submitted once after the final flush', async () => {
  const { live, events, captions } = await setup();
  live.heard();
  events.preview('I');
  events.final('I agree.');
  events.preview('But');
  const result = live.finish();
  events.final('But why?');
  events.ended();
  assert.equal(await result, 'I agree. But why?');
  assert.deepEqual(captions, ['I', 'I agree.', 'I agree. But']);
  assert.equal(await live.finish(), 'I agree. But why?');
});

test('a missing last phrase, disconnected recognizer or early end selects the saved clip', async () => {
  for (const reason of ['partial', 'failed', 'early', 'empty']) {
    const { live, events } = await setup();
    live.heard();
    if (reason !== 'empty') events.final('First.');
    if (reason === 'partial') events.preview('Second');
    if (reason === 'failed') events.failed();
    if (reason === 'early') events.ended();
    const result = live.finish();
    events.ended();
    assert.equal(await result, '');
  }
});

test('aborting or cancelling a turn closes the stream and ignores late callbacks', async () => {
  const { live, controller, events, captions, calls } = await setup();
  live.heard();
  events.final('Hi.');
  controller.abort();
  live.cancel();
  events.preview('late');
  events.ended();
  assert.equal(await live.finish(), '');
  assert.deepEqual(calls, ['dispose']);
  assert.deepEqual(captions, ['Hi.']);
});

test('a stalled stream has a bounded fallback even after one final phrase', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { live, events, calls } = await setup();
  live.heard();
  events.final('First.');
  const result = live.finish();
  t.mock.timers.tick(801);
  assert.equal(await result, '');
  assert.deepEqual(calls, ['end', 'dispose']);
});

test('a late connection after fallback cannot flush queued audio', async () => {
  let resume!: () => void;
  const gate = new Promise<void>((resolve) => {
    resume = resolve;
  });
  const disposed: string[] = [];
  const live = startLiveSpeech(
    'en-US',
    createSpeechAuthorization(),
    new AbortController().signal,
    () => {},
    async () => {
      await gate;
      return {
        write() {
          disposed.push('write');
        },
        end() {},
        dispose() {
          disposed.push('dispose');
        },
      };
    }
  );
  live.heard();
  live.write(new Float32Array(500));
  assert.equal(await live.finish(), '');
  resume();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(disposed, ['dispose']);
});

test('speech tokens are reused only within a practice session with enough time for a whole recording', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 10000 });
  const request = t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ token: 'test', region: 'eastus', expiresIn: 540 })
  );
  const auth = createSpeechAuthorization();
  const { signal } = new AbortController();
  await auth(signal);
  t.mock.timers.tick(400000);
  await auth(signal);
  assert.equal(request.mock.callCount(), 1);
  await createSpeechAuthorization()(signal);
  assert.equal(request.mock.callCount(), 2);
  t.mock.timers.tick(70000);
  await auth(signal);
  assert.equal(request.mock.callCount(), 3);
});

test('warmup and the first capture share one token request and failures can retry', async (t) => {
  let ok = false;
  const request = t.mock.method(globalThis, 'fetch', async () =>
    ok
      ? Response.json({ token: 'test', region: 'eastus', expiresIn: 540 })
      : new Response(null, { status: 503 })
  );
  const auth = createSpeechAuthorization();
  const { signal } = new AbortController();
  const first = auth(signal);
  assert.equal(auth(signal), first);
  await assert.rejects(first);
  ok = true;
  const next = await auth(signal);
  assert.equal(next.region, 'eastus');
  assert.equal(request.mock.callCount(), 2);
});

test('late recognition activity avoids a second upload without accepting interim words', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { live, events, calls } = await setup();
  live.heard();
  const result = live.finish();
  t.mock.timers.tick(725);
  events.preview('a cup');
  t.mock.timers.tick(320);
  events.final('A cup of coffee.');
  events.ended();
  assert.equal(await result, 'A cup of coffee.');
  assert.deepEqual(calls, ['end', 'dispose']);
});
test('a fresh preview cannot extend the end timeout twice or submit partial text', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { live, events, calls } = await setup();
  live.heard();
  events.preview('a cup');
  const result = live.finish();
  t.mock.timers.tick(800);
  t.mock.timers.tick(100);
  assert.deepEqual(calls, ['end']);
  events.preview('a cup of');
  t.mock.timers.tick(301);
  assert.equal(await result, '');
  assert.deepEqual(calls, ['end', 'dispose']);
});

for (const beforeStop of [true, false]) {
  test(
    'a timed final covering the PCM tail skips the closing handshake, before stop: ' +
      beforeStop,
    async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const { live, events, calls } = await setup();
      live.heard();
      live.write(new Float32Array(16000).fill(0.08));
      live.write(new Float32Array(8800));
      if (beforeStop) events.final('Coffee.', 16000);
      assert.deepEqual(calls, []);
      const result = live.finish();
      if (!beforeStop) events.final('Coffee.', 16000);
      await Promise.resolve();
      assert.deepEqual(calls, ['end', 'dispose']);
      events.ended();
      assert.equal(await result, 'Coffee.');
    }
  );
}
test('later sound, incomplete words, noise and invalid offsets never release an early prefix', async () => {
  for (const reason of [
    'tail',
    'preview',
    'noise',
    'future',
    'short',
    'untimed',
  ]) {
    const { live, events, calls } = await setup();
    live.heard();
    live.write(new Float32Array(16000).fill(0.08));
    events.final(
      'One.',
      reason === 'untimed' ? undefined : reason === 'future' ? 25000 : 16000
    );
    if (reason === 'tail') live.write(new Float32Array(4000).fill(0.04));
    if (reason === 'preview') events.preview('two');
    live.write(
      new Float32Array(reason === 'short' ? 3200 : 8800).fill(
        reason === 'noise' ? 0.005 : 0
      )
    );
    const pending = live.finish();
    await Promise.resolve();
    assert.deepEqual(calls, ['end']);
    events.final('Two.');
    events.ended();
    assert.equal(await pending, 'One. Two.');
  }
});
test('discarded pre-roll never shifts a confirmed phrase beyond the PCM stream', async () => {
  const { live, events, calls } = await setup();
  for (let i = 0; i < 22; i++) live.write(new Float32Array(1600));
  live.heard();
  live.write(new Float32Array(8000).fill(0.05));
  live.write(new Float32Array(8000));
  events.final('Tea.', 24000);
  const result = live.finish();
  assert.deepEqual(calls, ['end', 'dispose']);
  assert.equal(await result, 'Tea.');
});

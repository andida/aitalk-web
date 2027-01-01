import assert from 'node:assert/strict';
import test from 'node:test';

import { createLocalTurns, supportsTurnLanguage } from './local-turn';
import { liveEndpoint } from './speech-endpoint';

const voice = { speaking: true, quiet: 0, voiced: 5, score: null };
const pause = (quiet: number, score: number | null) => ({
  speaking: false,
  quiet,
  score,
  voiced: 0,
});

test('use supported locale tags only, including fallback for Cantonese', () => {
  for (const tag of ['en-US', 'zh_CN', 'ja', 'ko-KR', 'vi-VN'])
    assert.ok(supportsTurnLanguage(tag));
  for (const tag of ['zh-HK', 'yue', 'zh-Hant-HK', 'th', ''])
    assert.ok(!supportsTurnLanguage(tag));
});

test('hands-free silence cannot arm, even if RMS is high', () => {
  const tick = liveEndpoint(false);
  for (let i = 0; i < 60; i++)
    assert.equal(tick(0.06, pause(i * 40, null)), 'waiting');
  assert.equal(tick(0.005, voice), 'speech');
  assert.equal(tick(0, pause(576, 0.88)), 'send');
});

test('wait longer on incomplete phrases and drop the old score on resumption', () => {
  const tick = liveEndpoint(true);
  tick(0.05, voice);
  assert.equal(tick(0, pause(960, 0.1)), 'speech');
  assert.equal(tick(0, pause(2752, 0.1)), 'speech');
  assert.equal(tick(0.06, voice), 'speech');
  assert.equal(tick(0, pause(640, 0.88)), 'speech');
  assert.equal(tick(0, pause(864, 0.88)), 'send');
});

test('cold, failed and slow models fall back without losing the turn', () => {
  const tick = liveEndpoint(false);
  for (let i = 0; i < 30; i++) tick(0.04);
  for (let i = 0; i < 13; i++) assert.equal(tick(0, voice), 'speech');
  assert.equal(tick(0, voice), 'send');
  const soft = liveEndpoint(false);
  soft(0.004, voice);
  for (let i = 0; i < 29; i++) assert.equal(soft(0), 'speech');
  assert.equal(soft(0), 'send');
});

test('reused worker never transfers recording buffers or accepts old decisions', () => {
  const workers: FakeWorker[] = [];
  class FakeWorker {
    messages: { id: number; samples?: Float32Array }[] = [];
    onmessage!: (event: { data: unknown }) => void;
    stopped = false;
    constructor() {
      workers.push(this);
    }
    terminate() {
      this.stopped = true;
    }
    postMessage(value: { id: number; samples?: Float32Array }) {
      this.messages.push(value);
    }
    receive(data: unknown) {
      this.onmessage({ data });
    }
  }
  const before = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  Object.defineProperty(globalThis, 'Worker', {
    value: FakeWorker,
    configurable: true,
  });
  const session = createLocalTurns();
  try {
    assert.equal(session.begin('yue'), undefined);
    assert.equal(workers.length, 0);
    const first = session.begin('en-US')!;
    const w = workers[0];
    w.receive({ type: 'ready' });
    const id = w.messages[0].id;
    const pcm = Float32Array.of(0.1, 0.2);
    first.write(pcm);
    assert.notEqual(w.messages[1].samples!.buffer, pcm.buffer);
    const send = (id: number, stamp = performance.now()) =>
      w.receive({ type: 'state', id, stamp, ...voice });
    send(id);
    assert.ok(first.current()?.speaking);
    session.stop();
    const second = session.begin('en-US')!;
    send(id);
    assert.equal(second.current(), undefined);
    const newId = w.messages.at(-1)!.id;
    send(newId, performance.now() - 1000);
    assert.equal(second.current(), undefined);
    send(newId);
    assert.ok(second.current()?.speaking);
    assert.equal(first.current(), undefined);
    w.receive({ type: 'failed' });
    assert.equal(second.current(), undefined);
    assert.ok(w.stopped);
  } finally {
    session.close();
    if (before) Object.defineProperty(globalThis, 'Worker', before);
    else Reflect.deleteProperty(globalThis, 'Worker');
  }
});

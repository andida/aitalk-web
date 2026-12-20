import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import { openTurnChannel } from './turn-channel';
import { readVoiceResponse } from './voice-turn';

function connect(t: TestContext) {
  const opened: Socket[] = [];
  class Socket {
    static OPEN = 1;
    readyState = 1;
    onopen?: () => void;
    onmessage?: (event: { data: string }) => void;
    onclose?: (event: { code: number }) => void;
    sent: string[] = [];
    constructor(url: URL) {
      opened.push(this);
      assert.equal(url.href, 'wss://aitalk.im/api/aitalk/voice-channel');
    }
    close() {
      this.readyState = 3;
    }
    send(text: string) {
      this.sent.push(text);
    }
    frame(data: string) {
      this.onmessage?.({ data });
    }
  }
  for (const [name, value] of Object.entries({
    WebSocket: Socket,
    location: { href: 'https://aitalk.im/practice?lesson=1' },
  })) {
    const before = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { value, configurable: true });
    t.after(() => {
      if (before) Object.defineProperty(globalThis, name, before);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
  const controller = new AbortController();
  const channel = openTurnChannel('context', controller.signal)!;
  const socket = opened[0];
  socket.onopen!();
  return { channel, socket, controller, opened };
}

test('one prepared turn consumes the same streaming frames as HTTP, before grading', async (t) => {
  const { socket, channel } = connect(t);
  assert.deepEqual(socket.sent, ['context']);
  socket.frame('ready');
  const response = channel.send('context', 'hello')!;
  assert.deepEqual(socket.sent, ['context', '{"text":"hello"}']);
  socket.frame('{"text":"hello"}\n');
  const line = Promise.withResolvers<string>();
  const { reply } = await readVoiceResponse(response, (text) =>
    line.resolve(text)
  );
  socket.frame('{"line":"Welcome!"}\n');
  assert.equal(await line.promise, 'Welcome!');
  socket.frame('{"reply":"Welcome!"}\n');
  socket.frame('done');
  assert.equal((await reply)?.reply, 'Welcome!');
  assert.equal(socket.readyState, 3);
});

for (const change of ['not ready', 'edited', 'cancelled'])
  test(change + ' does not send stale speech', (t) => {
    const { socket, channel, controller } = connect(t);
    if (change !== 'not ready') socket.frame('ready');
    if (change === 'cancelled') controller.abort();
    assert.equal(
      channel.send(change === 'edited' ? 'changed' : 'context', 'hello'),
      undefined
    );
    assert.deepEqual(socket.sent, ['context']);
    assert.equal(socket.readyState, 3);
  });

test('interrupted committed turns fail visibly instead of being silently retried', async (t) => {
  const { socket, channel, opened } = connect(t);
  socket.frame('ready');
  const response = channel.send('context', 'hello')!;
  socket.onclose!({ code: 1006 });
  await assert.rejects(readVoiceResponse(response), /interrupted/);
  assert.equal(socket.sent.length, 2);
  assert.equal(opened.length, 1);
});

test('one early disconnect can reconnect during capture without resending speech', (t) => {
  const { channel, socket, opened } = connect(t);
  socket.onclose!({ code: 1006 });
  assert.equal(opened.length, 2);
  const retry = opened[1];
  retry.onopen!();
  retry.frame('ready');
  assert.ok(channel.send('context', 'hello'));
  assert.deepEqual(socket.sent, ['context']);
  assert.deepEqual(retry.sent, ['context', '{"text":"hello"}']);
  retry.frame('done');
  assert.equal(opened.length, 2);
});

test('a second connection fault falls back before committing anything', (t) => {
  const { channel, socket, opened } = connect(t);
  socket.onclose!({ code: 1012 });
  opened[1].onclose!({ code: 1006 });
  assert.equal(opened.length, 2);
  assert.equal(channel.send('context', 'hello'), undefined);
  assert.deepEqual(opened[1].sent, []);
});

test('normal closure and policy failures do not reconnect', (t) => {
  const { channel, socket, opened } = connect(t);
  socket.onclose!({ code: 1008 });
  assert.equal(opened.length, 1);
  assert.equal(channel.send('context', 'hello'), undefined);
});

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
    onclose?: () => void;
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
  return { channel, socket, controller };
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
  const { socket, channel } = connect(t);
  socket.frame('ready');
  const response = channel.send('context', 'hello')!;
  socket.onclose!();
  await assert.rejects(readVoiceResponse(response), /interrupted/);
  assert.equal(socket.sent.length, 2);
});

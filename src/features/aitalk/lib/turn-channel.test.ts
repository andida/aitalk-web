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
    onmessage?: (event: { data: string | ArrayBuffer }) => void;
    onclose?: (event: { code: number }) => void;
    sent: string[] = [];
    constructor(url: URL) {
      opened.push(this);
      assert.equal(
        url.href,
        'wss://aitalk.im/api/aitalk/voice-channel?audio=binary'
      );
    }
    close() {
      this.readyState = 3;
    }
    send(text: string) {
      this.sent.push(text);
    }
    frame(data: string | ArrayBuffer) {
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

for (const winner of [0, 1])
  test(
    'stalled setup gives either socket one chance, winner ' + winner,
    async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const { channel, opened } = connect(t);
      t.mock.timers.tick(1500);
      assert.equal(opened.length, 2);
      const selected = opened[winner];
      const loser = opened[1 - winner];
      opened[1].onopen!();
      const late = loser.onmessage!;
      selected.frame('ready');
      assert.equal(loser.readyState, 3);
      late({ data: 'ready' });
      const response = channel.send('context', 'coffee')!;
      assert.throws(() => channel.send('context', 'coffee'), /already sent/);
      assert.deepEqual(loser.sent, ['context']);
      assert.deepEqual(selected.sent, ['context', '{"text":"coffee"}']);
      selected.frame('{"text":"coffee"}\n{"line":"Hot?","spoken":true}\n');
      selected.frame(Uint8Array.from([0, 255, 1, 0, 10, 123]).buffer);
      selected.frame('{"audioEnd":true}\n{"reply":"Hot?"}\n');
      selected.frame('done');
      let received!: Promise<ArrayBuffer>;
      const { reply } = await readVoiceResponse(response, (_, audio) => {
        received = audio!.arrayBuffer();
      });
      assert.equal((await reply)?.reply, 'Hot?');
      assert.deepEqual(
        new Uint8Array(await received),
        new Uint8Array([255, 1, 0, 10, 123])
      );
      t.mock.timers.tick(50000);
      assert.equal(opened.length, 2);
    }
  );
test('an early ready response prevents a second connection', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { channel, socket, opened } = connect(t);
  socket.frame('ready');
  t.mock.timers.tick(3000);
  assert.equal(opened.length, 1);
  channel.close();
});
test('abort tears down both slow connections with no transcript', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { opened, controller } = connect(t);
  t.mock.timers.tick(2000);
  assert.equal(opened.length, 2);
  controller.abort();
  for (const s of opened) assert.equal(s.readyState, 3);
  assert.deepEqual(
    opened.map((s) => s.sent),
    [['context'], []]
  );
});

test('a stalled ready frame starts the backup earlier than a full upgrade timeout', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { channel, opened } = connect(t);
  t.mock.timers.tick(499);
  assert.equal(opened.length, 1);
  t.mock.timers.tick(1);
  assert.equal(opened.length, 2);
  t.mock.timers.tick(2000);
  assert.equal(opened.length, 2);
  channel.close();
});

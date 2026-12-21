import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';

import { openTurnChannel, reserveTurnChannel } from './turn-channel';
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
        'wss://aitalk.im/api/aitalk/voice-channel?audio=binary&warm=1'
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
  const response = (await channel.send('context', 'hello'))!;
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
  test(change + ' does not send stale speech', async (t) => {
    const { socket, channel, controller } = connect(t);
    if (change !== 'not ready') socket.frame('ready');
    if (change === 'cancelled') controller.abort();
    assert.equal(
      await channel.send(change === 'edited' ? 'changed' : 'context', 'hello'),
      undefined
    );
    assert.deepEqual(socket.sent, ['context']);
    assert.equal(socket.readyState, 3);
  });

test('interrupted committed turns fail visibly instead of being silently retried', async (t) => {
  const { socket, channel, opened } = connect(t);
  socket.frame('ready');
  const response = (await channel.send('context', 'hello'))!;
  socket.onclose!({ code: 1006 });
  await assert.rejects(readVoiceResponse(response), /interrupted/i);
  assert.equal(socket.sent.length, 2);
  assert.equal(opened.length, 1);
});

test('one early disconnect can reconnect during capture without resending speech', async (t) => {
  const { channel, socket, opened } = connect(t);
  socket.onclose!({ code: 1006 });
  assert.equal(opened.length, 2);
  const retry = opened[1];
  retry.onopen!();
  retry.frame('ready');
  assert.ok(await channel.send('context', 'hello'));
  assert.deepEqual(socket.sent, ['context']);
  assert.deepEqual(retry.sent, ['context', '{"text":"hello"}']);
  retry.frame('done');
  assert.equal(opened.length, 2);
});

test('a second connection fault falls back before committing anything', async (t) => {
  const { channel, socket, opened } = connect(t);
  socket.onclose!({ code: 1012 });
  opened[1].onclose!({ code: 1006 });
  assert.equal(opened.length, 2);
  assert.equal(await channel.send('context', 'hello'), undefined);
  assert.deepEqual(opened[1].sent, []);
});

test('normal closure and policy failures do not reconnect', async (t) => {
  const { channel, socket, opened } = connect(t);
  socket.onclose!({ code: 1008 });
  assert.equal(opened.length, 1);
  assert.equal(await channel.send('context', 'hello'), undefined);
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
      const response = (await channel.send('context', 'coffee'))!;
      await assert.rejects(
        () => channel.send('context', 'coffee'),
        /already sent/
      );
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
test('an early ready response prevents a second connection', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { channel, socket, opened } = connect(t);
  socket.frame('ready');
  t.mock.timers.tick(3000);
  assert.equal(opened.length, 1);
  channel.close();
});
test('abort tears down both slow connections with no transcript', async (t) => {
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

test('a stalled ready frame starts the backup earlier than a full upgrade timeout', async (t) => {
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

test('a lost socket trailer preserves queued MP3, audioEnd and grade', async (t) => {
  const { socket, channel } = connect(t);
  socket.frame('ready');
  const response = (await channel.send('context', 'hello'))!;
  socket.frame('{"text":"hello"}\n{"line":"Hi","spoken":true}\n');
  socket.frame(Uint8Array.of(0, 255, 4).buffer);
  socket.frame('{"audioEnd":true}\n{"reply":"Hi"}\n');
  socket.onclose!({ code: 1006 });
  let bytes!: Promise<ArrayBuffer>;
  const { reply } = await readVoiceResponse(response, (_, audio) => {
    bytes = audio!.arrayBuffer();
  });
  assert.equal((await reply)?.reply, 'Hi');
  assert.deepEqual(new Uint8Array(await bytes), Uint8Array.of(255, 4));
});

function browserWindow(t: TestContext) {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {},
  });
  t.after(() => {
    if (old) Object.defineProperty(globalThis, 'window', old);
    else Reflect.deleteProperty(globalThis, 'window');
  });
}

function standby(
  t: TestContext,
  commit: () => Response,
  check?: () => Response | Promise<Response>
) {
  browserWindow(t);
  const calls: {
    phase: string | null;
    body: BodyInit | null | undefined;
    id: string | null;
  }[] = [];
  t.mock.method(
    globalThis,
    'fetch',
    async (path: string, init: RequestInit) => {
      assert.equal(path, '/api/aitalk/voice-standby');
      const h = new Headers(init.headers);
      const phase = h.get('X-Aitalk-Phase');
      calls.push({ phase, body: init.body, id: h.get('X-Aitalk-Standby') });
      if (phase === 'commit') return commit();
      if (phase === 'check' && check) return check();
      return new Response(null, { status: 204 });
    }
  );
  const current = connect(t);
  current.socket.onclose!({ code: 1006 });
  return { ...current, calls };
}
test('failed upgrades start HTTP before transcription and only commit the final words once', async (t) => {
  const { calls, channel, opened } = standby(t, () => new Response('ok'));
  assert.deepEqual(
    calls.map((c) => c.body),
    ['context']
  );
  opened[1].onclose!({ code: 1006 });
  const response = await channel.send('context', 'coffee');
  assert.equal(await response?.text(), 'ok');
  assert.deepEqual(
    calls.map((c) => c.phase),
    ['prepare', 'commit']
  );
  assert.equal(calls[1].id, calls[0].id);
  assert.equal(calls[1].body, '{"text":"coffee"}');
  await assert.rejects(channel.send('context', 'coffee'), /already sent/);
});
test('socket recovery discards the standby without submitting text twice', async (t) => {
  const { calls, channel, opened } = standby(t, () => {
    throw Error();
  });
  opened[1].frame('ready');
  await channel.send('context', 'hello');
  opened[1].frame('done');
  assert.deepEqual(
    calls.map((c) => c.phase),
    ['prepare', 'cancel']
  );
});
test('only an explicit unclaimed slot permits HTTP fallback', async (t) => {
  const { channel } = standby(
    t,
    () =>
      new Response(null, { status: 409, headers: { 'X-Aitalk-Not-Sent': '1' } })
  );
  assert.equal(await channel.send('context', 'coffee'), undefined);
});
test('a lost acknowledgement never triggers a second request', async (t) => {
  const { calls, channel } = standby(t, () => {
    throw Error('lost');
  });
  await assert.rejects(channel.send('context', 'coffee'), /lost/);
  await assert.rejects(channel.send('context', 'coffee'), /already sent/);
  assert.equal(calls.length, 2);
});

test('a playback reservation is reused only for the same live recording context', async (t) => {
  const { channel, socket, opened, controller } = connect(t);
  assert.equal(
    reserveTurnChannel(channel, 'context', controller.signal),
    channel
  );
  assert.equal(opened.length, 1);
  assert.equal(channel.matches('context', new AbortController().signal), false);
  const next = reserveTurnChannel(
    channel,
    'different voice',
    controller.signal
  )!;
  assert.equal(opened.length, 2);
  assert.equal(socket.readyState, 3);
  assert.deepEqual(socket.sent, ['context']);
  controller.abort();
  assert.equal(next.matches('different voice', controller.signal), false);
});

test('an old reservation or one that already received speech cannot be reused', async (t) => {
  let now = 100;
  t.mock.method(Date, 'now', () => now);
  const { channel, socket, controller } = connect(t);
  now += 16000;
  assert.equal(channel.matches('context', controller.signal), false);
  now = 101;
  socket.frame('ready');
  await channel.send('context', 'coffee');
  assert.equal(channel.matches('context', controller.signal), false);
  socket.frame('done');
});
test('a missing standby is prepared afresh before any final transcript', async (t) => {
  let now = 0;
  t.mock.method(Date, 'now', () => now);
  const { channel, controller, calls } = standby(
    t,
    () => new Response('ok'),
    () => new Response(null, { status: 410 })
  );
  await new Promise((r) => setImmediate(r));
  now = 800;
  assert.equal(
    reserveTurnChannel(channel, 'context', controller.signal),
    channel
  );
  await new Promise((r) => setImmediate(r));
  await channel.send('context', 'coffee');
  assert.deepEqual(
    calls.map((c) => c.phase),
    ['prepare', 'check', 'prepare', 'commit']
  );
  assert.equal(calls[1].body, '');
  assert.notEqual(calls[0].id, calls[2].id);
  assert.equal(calls[2].id, calls[3].id);
});
test('a stalled health check neither blocks submission nor replaces a committed slot', async (t) => {
  let now = 0;
  t.mock.method(Date, 'now', () => now);
  const check = Promise.withResolvers<Response>();
  const { channel, calls } = standby(
    t,
    () => new Response('ok'),
    () => check.promise
  );
  await new Promise((r) => setImmediate(r));
  channel.checkStandby();
  assert.equal(calls.length, 1);
  now = 1500;
  channel.checkStandby();
  channel.checkStandby();
  assert.equal(await (await channel.send('context', 'coffee'))?.text(), 'ok');
  check.resolve(new Response(null, { status: 410 }));
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(
    calls.map((c) => c.phase),
    ['prepare', 'check', 'commit']
  );
});

test('only the winning connection primes synthesis, with no transcript until commit', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { channel, opened, socket } = connect(t);
  t.mock.timers.tick(500);
  const second = opened[1];
  second.onopen!();
  const late = socket.onmessage!;
  second.frame('ready:warm');
  late({ data: 'ready:warm' });
  assert.deepEqual(socket.sent, ['context']);
  assert.deepEqual(second.sent, ['context', 'warm']);
  const response = await channel.send('context', 'coffee');
  assert.ok(response);
  assert.deepEqual(second.sent, ['context', 'warm', '{"text":"coffee"}']);
  second.frame('done');
});

test('a late socket cannot displace an established standby just before commit', async (t) => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const { channel, calls, opened } = standby(t, () => new Response('ok'));
  await new Promise((r) => setImmediate(r));
  now += 300;
  opened[1].onopen!();
  opened[1].frame('ready:warm');
  assert.equal(opened[1].readyState, 3);
  assert.deepEqual(opened[1].sent, ['context']);
  assert.equal(await (await channel.send('context', 'tea'))?.text(), 'ok');
  assert.deepEqual(
    calls.map((c) => c.phase),
    ['prepare', 'commit']
  );
  await assert.rejects(channel.send('context', 'tea'), /already sent/);
});
test('a near tie still uses the socket and cancels the unused standby', async (t) => {
  let now = 1000;
  t.mock.method(Date, 'now', () => now);
  const { channel, calls, opened } = standby(t, () => assert.fail());
  await new Promise((r) => setImmediate(r));
  now += 250;
  opened[1].onopen!();
  opened[1].frame('ready:warm');
  await channel.send('context', 'tea');
  opened[1].frame('done');
  assert.deepEqual(opened[1].sent, ['context', 'warm', '{"text":"tea"}']);
  assert.deepEqual(
    calls.map((c) => c.phase),
    ['prepare', 'cancel']
  );
});

test('a recent fallback starts HTTP at once for this session only', async (t) => {
  const { channel, controller, calls } = standby(t, () => new Response('done'));
  await channel.send('context', 'coffee');
  assert.equal(calls.length, 2);
  const next = openTurnChannel('next', controller.signal)!;
  assert.equal(calls[2].phase, 'prepare');
  assert.equal(calls[2].body, 'next');
  const other = openTurnChannel('other', new AbortController().signal)!;
  assert.equal(calls.length, 3);
  next.close();
  other.close();
});

for (const failure of ['reset', 'gateway', 'expired'])
  test(
    'lost headers reattach once without replaying text: ' + failure,
    async (t) => {
      browserWindow(t);
      const calls: string[] = [];
      const from: (string | null)[] = [];
      t.mock.method(
        globalThis,
        'fetch',
        async (_path: string, init: RequestInit) => {
          const h = new Headers(init.headers);
          const phase = h.get('X-Aitalk-Phase')!;
          calls.push(phase);
          from.push(h.get('X-Aitalk-From'));
          if (phase === 'prepare')
            return new Response(null, {
              status: 204,
              headers: { 'X-Aitalk-Recovery': '1' },
            });
          if (phase === 'commit') {
            assert.equal(init.body, '{"text":"tea"}');
            if (failure === 'gateway')
              return new Response(null, { status: 502 });
            throw new TypeError('connection reset');
          }
          assert.equal(init.body, '');
          if (failure === 'expired') return new Response(null, { status: 410 });
          const { packVoice } = await import('./voice-framing');
          const { voiceResponse } = await import('./voice-turn');
          const reply = packVoice(
            voiceResponse(
              'tea',
              async () => ({ reply: 'Hot?' }),
              'failed',
              undefined,
              [],
              { binary: true }
            )
          );
          reply.headers.set('X-Aitalk-Recovery', '1');
          reply.headers.set('X-Aitalk-From', '0');
          return reply;
        }
      );
      const current = connect(t);
      current.socket.onclose!({ code: 1006 });
      await new Promise((r) => setImmediate(r));
      calls.length = 0;
      from.length = 0;
      const pending = current.channel.send('context', 'tea');
      if (failure === 'expired') await assert.rejects(pending, /unavailable/);
      else {
        const result = await readVoiceResponse((await pending)!);
        assert.equal((await result.reply)?.reply, 'Hot?');
      }
      assert.deepEqual(calls, ['commit', 'resume']);
      assert.deepEqual(from, [null, '0']);
    }
  );

async function delayedHeaders(t: TestContext, preparePending = false) {
  browserWindow(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const commit = Promise.withResolvers<Response>();
  const secondCommit = Promise.withResolvers<Response>();
  const join = Promise.withResolvers<Response>();
  const prepare = Promise.withResolvers<Response>();
  const calls: {
    phase: string;
    body?: BodyInit | null;
    id: string | null;
    from: string | null;
    priority?: string;
    signal?: AbortSignal | null;
  }[] = [];
  const { VoiceRecovery } = await import('./voice-recovery');
  const { packVoice } = await import('./voice-framing');
  const { voiceResponse } = await import('./voice-turn');
  const bytes = Uint8Array.of(255, 243, 136, 196);
  const window = new VoiceRecovery(
    packVoice(
      voiceResponse(
        'tea',
        async (onLine) => {
          onLine('Here you go.');
          return { reply: 'Here you go.' };
        },
        'failed',
        async () => new Response(bytes),
        [],
        { binary: true, standby: true }
      )
    )
  );
  t.mock.method(
    globalThis,
    'fetch',
    async (_path: string, init: RequestInit) => {
      const h = new Headers(init.headers);
      const phase = h.get('X-Aitalk-Phase')!;
      calls.push({
        phase,
        body: init.body,
        id: h.get('X-Aitalk-Standby'),
        from: h.get('X-Aitalk-From'),
        priority: init.priority,
        signal: init.signal,
      });
      const second = calls[0].id !== h.get('X-Aitalk-Standby');
      if (phase === 'commit')
        return second ? secondCommit.promise : commit.promise;
      if (phase === 'join')
        return second ? new Response(null, { status: 410 }) : join.promise;
      if (phase === 'prepare') return prepare.promise;
      if (phase === 'resume')
        return window.resume(Number(h.get('X-Aitalk-From')))!;
      throw Error(phase);
    }
  );
  const { channel, socket, controller } = connect(t);
  socket.onclose!({ code: 1006 });
  const ready = () =>
    prepare.resolve(
      new Response(null, { status: 204, headers: { 'X-Aitalk-Recovery': '1' } })
    );
  if (!preparePending) ready();
  await new Promise((r) => setImmediate(r));
  const pending = channel.send('context', 'tea');
  return {
    calls,
    window,
    bytes,
    pending,
    ready,
    controller,
    commit,
    secondCommit,
    join,
  };
}
for (const slowPrepare of [false, true]) {
  test(
    'stalled headers join the same turn without text and retain audio resumption, pending prepare ' +
      slowPrepare,
    async (t) => {
      const d = await delayedHeaders(t, slowPrepare);
      t.mock.timers.tick(449);
      assert.equal(d.calls.length, 2);
      t.mock.timers.tick(1);
      d.ready();
      assert.equal(d.calls[2].phase, 'join');
      assert.equal(d.calls[2].body, '');
      assert.equal(d.calls[2].from, '0');
      assert.equal(d.calls[2].priority, 'high');
      assert.equal(d.calls[2].id, d.calls[1].id);
      const reply = d.window.join()!;
      const bytes = await reply.arrayBuffer();
      d.join.resolve(
        new Response(bytes.slice(0, -3), { headers: reply.headers })
      );
      const started = (await d.pending)!;
      assert.equal(d.calls[1].signal?.aborted, true);
      const late = d.window.initial();
      d.commit.resolve(late);
      let audio!: Promise<ArrayBuffer>;
      const parsed = await readVoiceResponse(started, (_, a) => {
        audio = a!.arrayBuffer();
      });
      assert.equal((await parsed.reply)?.reply, 'Here you go.');
      assert.deepEqual(new Uint8Array(await audio), d.bytes);
      assert.deepEqual(
        d.calls.map((c) => c.phase),
        ['prepare', 'commit', 'join', 'resume']
      );
      assert.equal(
        d.calls.filter((c) => c.body === '{"text":"tea"}').length,
        1
      );
      assert.ok(Number(d.calls[3].from) > 0);
    }
  );
}
for (const failure of [
  'late',
  'expired',
  'wrong offset',
  'network',
  'fast primary',
]) {
  test(
    'the original voice response survives an unsuccessful join: ' + failure,
    async (t) => {
      const d = await delayedHeaders(t);
      if (failure !== 'fast primary') t.mock.timers.tick(450);
      if (failure === 'expired')
        d.join.resolve(new Response(null, { status: 410 }));
      if (failure === 'wrong offset') {
        const invalid = d.window.join()!;
        invalid.headers.set('X-Aitalk-From', '1');
        d.join.resolve(invalid);
      }
      if (failure === 'network') d.join.reject(new TypeError('offline'));
      await new Promise((r) => setImmediate(r));
      d.commit.resolve(d.window.initial());
      const result = await readVoiceResponse((await d.pending)!);
      if (failure === 'late') d.join.resolve(d.window.join()!);
      assert.equal((await result.reply)?.reply, 'Here you go.');
      t.mock.timers.tick(5000);
      assert.equal(d.calls.length, failure === 'fast primary' ? 2 : 3);
      assert.equal(d.calls[1].signal?.aborted, false);
    }
  );
}
test('leaving the conversation stops both pending readers', async (t) => {
  const d = await delayedHeaders(t);
  t.mock.timers.tick(450);
  d.controller.abort();
  assert.ok(d.calls.slice(1).every((c) => c.signal?.aborted));
  d.join.reject(new DOMException('cancel', 'AbortError'));
  d.commit.reject(new DOMException('cancel', 'AbortError'));
  await assert.rejects(d.pending, { name: 'AbortError' });
  assert.equal(d.calls.length, 3);
});

test('the next delayed turn checks earlier in the same conversation', async (t) => {
  const d = await delayedHeaders(t);
  t.mock.timers.tick(450);
  d.join.resolve(d.window.join()!);
  await (await d.pending)!.body!.cancel();
  const next = openTurnChannel('next', d.controller.signal)!;
  await new Promise((r) => setImmediate(r));
  const pending = next.send('next', 'please');
  t.mock.timers.tick(179);
  assert.equal(d.calls.at(-1)?.phase, 'commit');
  t.mock.timers.tick(1);
  assert.equal(d.calls.at(-1)?.phase, 'join');
  d.secondCommit.resolve(new Response('ok'));
  assert.equal(await (await pending)!.text(), 'ok');
});

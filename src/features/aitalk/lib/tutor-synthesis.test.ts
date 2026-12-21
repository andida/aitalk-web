import assert from 'node:assert/strict';
import test from 'node:test';

import { prepareSpeechConnection } from './tutor-synthesis';

const env = { AZURE_SPEECH_KEY: 'fixture' };
const speech = {
  text: 'Tea & coffee?',
  name: 'en-US-Jenny:DragonHDLatestNeural',
  lang: 'en-US',
  style: 'friendly',
};
const tick = () => new Promise((resolve) => setImmediate(resolve));
class Socket extends EventTarget {
  frames: string[] = [];
  closed = false;
  accept() {}
  send(data: string) {
    this.frames.push(data);
  }
  close() {
    this.closed = true;
  }
  emit(data: string | ArrayBuffer) {
    this.dispatchEvent(new MessageEvent('message', { data }));
  }
  audio(path: string) {
    const header = new TextEncoder().encode('Path:' + path + '\r\n');
    const bytes = new Uint8Array(2 + header.length + 2);
    new DataView(bytes.buffer).setUint16(0, header.length);
    bytes.set(header, 2);
    bytes.set([255, 243], 2 + header.length);
    this.emit(bytes.buffer);
  }
}
test('connects while the model works and streams only MP3 payloads from one complete line', async (t) => {
  const socket = new Socket();
  const req = t.mock.method(globalThis, 'fetch', async () => ({
    webSocket: socket,
  }));
  const { signal } = new AbortController();
  const speak = prepareSpeechConnection(env, signal)!;
  await tick();
  assert.equal(req.mock.callCount(), 1);
  assert.equal(socket.frames.length, 1);
  assert.match(socket.frames[0], /^Path:speech.config/);
  const reader = speak(speech, signal)!.body!.getReader();
  assert.match(socket.frames[1], /audio-16khz-128kbitrate-mono-mp3/);
  assert.match(socket.frames[2], /Tea &amp; coffee\?/);
  assert.throws(() => speak(speech, signal), /already/);
  socket.audio('audio.metadata');
  socket.audio('audio');
  assert.deepEqual((await reader.read()).value, new Uint8Array([255, 243]));
  assert.equal(socket.closed, false);
  socket.emit('Path:turn.end\r\n\r\n');
  assert.equal((await reader.read()).done, true);
  assert.equal(socket.closed, true);
});
test('no waiting for a late socket, no duplicate synthesis and no fallback on rate limits', async (t) => {
  const socket = new Socket();
  const { signal } = new AbortController();
  const request = t.mock.method(globalThis, 'fetch', async () => ({
    webSocket: socket,
  }));
  assert.equal(
    prepareSpeechConnection(env, signal)!(speech, signal),
    undefined
  );
  await tick();
  assert.equal(socket.closed, true);
  assert.equal(socket.frames.length, 0);
  request.mock.restore();
  t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, { status: 429 })
  );
  const limited = prepareSpeechConnection(env, signal)!;
  await tick();
  assert.equal(limited(speech, signal)?.status, 429);
});
test('cancellation and corrupt speech data close the socket and fail the stream', async (t) => {
  for (const abort of [true, false]) {
    const socket = new Socket();
    const req = t.mock.method(globalThis, 'fetch', async () => ({
      webSocket: socket,
    }));
    const turn = new AbortController();
    const speak = prepareSpeechConnection(env, turn.signal)!;
    await tick();
    const audio = speak(speech, new AbortController().signal)!;
    if (abort) turn.abort();
    else socket.emit(new ArrayBuffer(1));
    await assert.rejects(audio.arrayBuffer(), /interrupted/);
    assert.equal(socket.closed, true);
    req.mock.restore();
  }
});
test('standby requests a lower bitrate without changing voice or sample rate', async (t) => {
  const socket = new Socket();
  t.mock.method(globalThis, 'fetch', async () => ({ webSocket: socket }));
  const turn = new AbortController();
  const speak = prepareSpeechConnection(
    env,
    turn.signal,
    'audio-16khz-64kbitrate-mono-mp3'
  )!;
  await tick();
  const result = speak(speech, turn.signal)!;
  assert.match(socket.frames[1], /audio-16khz-64kbitrate-mono-mp3/);
  assert.ok(socket.frames[2].includes(speech.name));
  await result.body!.cancel();
  assert.equal(socket.closed, true);
});

for (const early of [true, false])
  test(
    'format is primed once, with no text until the reply, connecting first: ' +
      early,
    async (t) => {
      const socket = new Socket();
      t.mock.method(globalThis, 'fetch', async () => ({ webSocket: socket }));
      const turn = new AbortController();
      const speak = prepareSpeechConnection(env, turn.signal)!;
      if (early) await tick();
      speak.prime();
      speak.prime();
      await tick();
      assert.equal(socket.frames.length, 2);
      assert.match(socket.frames[0], /^Path:speech.config/);
      assert.match(socket.frames[1], /^Path:synthesis.context/);
      assert.ok(socket.frames.every((f) => !f.includes('Tea')));
      const response = speak(speech, turn.signal)!;
      assert.equal(socket.frames.length, 3);
      assert.match(socket.frames[2], /^Path:ssml/);
      socket.audio('audio');
      socket.emit('Path:turn.end\r\n\r\n');
      assert.equal((await response.arrayBuffer()).byteLength, 2);
      assert.equal(speak.expired(), false);
    }
  );
test('only previously opened idle sockets qualify for refresh', async (t) => {
  const socket = new Socket();
  t.mock.method(globalThis, 'fetch', async () => ({ webSocket: socket }));
  const turn = new AbortController();
  const speak = prepareSpeechConnection(env, turn.signal)!;
  await tick();
  assert.equal(speak.expired(), false);
  socket.dispatchEvent(new Event('close'));
  assert.equal(speak.expired(), true);
  turn.abort();
  assert.equal(speak.expired(), false);
});
test('a rejected format cannot send SSML on the dead socket', async (t) => {
  const socket = new Socket();
  t.mock.method(globalThis, 'fetch', async () => ({ webSocket: socket }));
  const turn = new AbortController();
  const speak = prepareSpeechConnection(env, turn.signal)!;
  speak.prime();
  await tick();
  socket.emit('Path:turn.end\r\n\r\n');
  assert.equal(speak(speech, turn.signal), undefined);
  assert.equal(socket.frames.length, 2);
});

test('stream input primes the selected voice before receiving a complete plain text line', async (t) => {
  const socket = new Socket();
  const fetchCall = t.mock.method(globalThis, 'fetch', async () => ({
    webSocket: socket,
  }));
  const { signal } = new AbortController();
  const { name, lang, style } = speech;
  const speak = prepareSpeechConnection(
    env,
    signal,
    'audio-16khz-64kbitrate-mono-mp3',
    { name, lang, style }
  )!;
  speak.prime();
  await tick();
  assert.match(
    String(fetchCall.mock.calls[0].arguments[0]),
    /com\/cognitiveservices\/websocket\/v2$/
  );
  const context = JSON.parse(socket.frames[1].split('\r\n\r\n')[1]);
  assert.deepEqual(context.synthesis.input, {
    bidirectionalStreamingMode: true,
    language: lang,
    voiceName: name,
    style,
  });
  assert.equal(
    context.synthesis.audio.outputFormat,
    'audio-16khz-64kbitrate-mono-mp3'
  );
  assert.equal(socket.frames.length, 2);
  const result = speak(speech, signal)!;
  assert.equal(result.headers.get('X-Aitalk-Input'), '2');
  assert.equal(socket.frames.length, 4);
  assert.match(socket.frames[2], /^Path:text\.piece\r\n/);
  assert.match(
    socket.frames[2],
    /Content-Type:text\/plain\r\n\r\nTea & coffee\?$/
  );
  assert.match(socket.frames[3], /^Path:text\.end\r\n/);
  assert.ok(socket.frames[3].endsWith('\r\n\r\n'));
  socket.audio('audio');
  socket.emit('Path:turn.end\r\n\r\n');
  assert.equal((await result.arrayBuffer()).byteLength, 2);
});
test('a primed voice cannot speak another persona or replay after a partial send', async (t) => {
  const socket = new Socket();
  t.mock.method(globalThis, 'fetch', async () => ({ webSocket: socket }));
  const { signal } = new AbortController();
  const speak = prepareSpeechConnection(env, signal, undefined, speech)!;
  await tick();
  assert.equal(speak({ ...speech, name: 'Different' }, signal), undefined);
  assert.equal(socket.frames.length, 1);
  const next = prepareSpeechConnection(env, signal, undefined, speech)!;
  await tick();
  const send = socket.send.bind(socket);
  socket.send = (frame: string) => {
    if (frame.startsWith('Path:text.end')) throw Error('disconnected');
    send(frame);
  };
  assert.throws(() => next(speech, signal), /interrupted/);
  assert.throws(() => next(speech, signal), /already/);
  assert.equal(
    socket.frames.filter((x) => x.startsWith('Path:text.piece')).length,
    1
  );
});

test('Worker voice upgrades reject redirects without forwarding the key', async (t) => {
  const socket = new Socket();
  const outbound = t.mock.method(globalThis, 'fetch', async () => ({
    status: 302,
    webSocket: socket,
  }));
  const { signal } = new AbortController();
  const speak = prepareSpeechConnection(env, signal)!;
  await tick();
  assert.equal(outbound.mock.calls[0].arguments[1]?.redirect, 'manual');
  assert.equal(outbound.mock.callCount(), 1);
  assert.equal(socket.frames.length, 0);
  assert.equal(speak(speech, signal), undefined);
});

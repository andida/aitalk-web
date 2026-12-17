import assert from 'node:assert/strict';
import test from 'node:test';

import {
  createSpeechBuffer,
  startWavCapture,
  startWebmRecorder,
  webmRecordingType,
} from './speech-capture';

test('a WebM encoder can reject a bitrate, reject start, or be missing entirely', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'MediaRecorder');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'MediaRecorder', original);
    else Reflect.deleteProperty(globalThis, 'MediaRecorder');
  });
  const stream = {} as MediaStream;
  let fail = false;
  const attempts: MediaRecorderOptions[] = [];
  class TestRecorder {
    static isTypeSupported(type: string) {
      return type === 'audio/webm';
    }
    constructor(input: MediaStream, options: MediaRecorderOptions) {
      assert.equal(input, stream);
      attempts.push(options);
      if (options.audioBitsPerSecond) throw new Error('unsupported bitrate');
    }
    start() {
      if (fail) throw new Error('unsupported encoder');
    }
  }
  Object.defineProperty(globalThis, 'MediaRecorder', {
    value: TestRecorder,
    configurable: true,
  });
  assert.equal(webmRecordingType(), 'audio/webm');
  assert.ok(startWebmRecorder(stream, webmRecordingType()));
  assert.deepEqual(attempts, [
    { mimeType: 'audio/webm', audioBitsPerSecond: 32000 },
    { mimeType: 'audio/webm' },
  ]);
  fail = true;
  assert.equal(startWebmRecorder(stream, webmRecordingType()), null);
  Reflect.deleteProperty(globalThis, 'MediaRecorder');
  assert.equal(webmRecordingType(), '');
});

test('WAV turns disconnect their nodes but leave the gesture-resumed context reusable', () => {
  let disconnected = 0;
  let closed = false;
  const node = () => ({
    connect() {},
    disconnect() {
      disconnected++;
    },
    gain: { value: 1 },
  });
  const context = {
    sampleRate: 48000,
    createMediaStreamSource: node,
    createScriptProcessor: node,
    createGain: node,
    async close() {
      closed = true;
    },
  } as unknown as AudioContext;
  const stream = {} as MediaStream;
  const first = startWavCapture(stream, context);
  first.stop();
  first.cancel();
  assert.equal(disconnected, 3);
  const second = startWavCapture(stream, context);
  second.cancel();
  assert.equal(disconnected, 6);
  assert.equal(closed, false);
});

test('only auto-send trims silent edges, preserving soft sounds and mid-answer pauses', async () => {
  const buffer = createSpeechBuffer(16000);
  const silence = new Float32Array(1600);
  const soft = silence.slice();
  soft[250] = 0.006;
  for (let i = 0; i < 10; i++) buffer.push(silence);
  buffer.push(soft);
  for (let i = 0; i < 5; i++) buffer.push(silence);
  buffer.push(soft);
  for (let i = 0; i < 10; i++) buffer.push(silence);
  const full = await buffer.wav().arrayBuffer();
  const trimmed = await buffer.wav(true).arrayBuffer();
  assert.equal(full.byteLength, 44 + 27 * 3200);
  assert.equal(trimmed.byteLength, 44 + 11 * 3200);
  assert.deepEqual(trimmed.slice(44), full.slice(44 + 8 * 3200, -8 * 3200));
  assert.equal(new DataView(trimmed).getUint32(40, true), 11 * 3200);
});

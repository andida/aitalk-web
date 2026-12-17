import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveSpeechCapture } from './speech-capture';

const mobileBrowser = {
  isSecureContext: true,
  navigator: {
    userAgent: 'Mozilla/5.0 (Linux; Android 15)',
    mediaDevices: {
      getUserMedia() {
        throw new Error('Detection must not request permission');
      },
    },
  },
};
const webAudio = {
  prototype: {
    createMediaStreamSource() {
      throw new Error('Detection must not open an audio stream');
    },
    createScriptProcessor() {
      throw new Error('Detection must not create audio nodes');
    },
    createGain() {
      throw new Error('Detection must not create audio nodes');
    },
  },
};

test('Web Audio keeps voice available without MediaRecorder or its MIME probe', () => {
  const wav = { format: 'wav', mimeType: 'audio/wav' };
  assert.deepEqual(
    resolveSpeechCapture({ ...mobileBrowser, AudioContext: webAudio }),
    wav
  );
  assert.deepEqual(
    resolveSpeechCapture({
      ...mobileBrowser,
      webkitAudioContext: webAudio,
      MediaRecorder: {},
    }),
    wav
  );
  assert.deepEqual(
    resolveSpeechCapture({
      ...mobileBrowser,
      AudioContext: webAudio,
      MediaRecorder: {
        isTypeSupported() {
          throw new Error('Unsupported MIME probe');
        },
      },
    }),
    wav
  );
});

test('WebM works without Web Audio when supported by MediaRecorder', () => {
  assert.deepEqual(
    resolveSpeechCapture({
      ...mobileBrowser,
      MediaRecorder: { isTypeSupported: (type) => type === 'audio/webm' },
    }),
    { format: 'webm', mimeType: 'audio/webm' }
  );
});

test('distinguishes insecure pages, missing mic access and missing encoders', () => {
  assert.equal(
    resolveSpeechCapture({ ...mobileBrowser, isSecureContext: false }),
    'insecure'
  );
  assert.equal(
    resolveSpeechCapture({
      ...mobileBrowser,
      navigator: { userAgent: 'Android' },
      AudioContext: webAudio,
    }),
    'no-microphone'
  );
  assert.equal(resolveSpeechCapture(mobileBrowser), 'no-recorder');
});

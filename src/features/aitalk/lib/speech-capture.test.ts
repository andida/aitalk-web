import assert from 'node:assert/strict';
import test from 'node:test';

import { encodeMonoWav, shouldCaptureSpeechAsWav } from './speech-capture';

test('iPhone recordings use wav even when webm is advertised', () => {
  assert.equal(
    shouldCaptureSpeechAsWav({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X)',
      mediaRecorderMimeType: 'audio/webm;codecs=opus',
    }),
    true
  );
  assert.equal(
    shouldCaptureSpeechAsWav({
      userAgent: 'Mozilla/5.0 (Linux; Android 15)',
      mediaRecorderMimeType: 'audio/webm;codecs=opus',
    }),
    false
  );
  assert.equal(
    shouldCaptureSpeechAsWav({
      userAgent: 'Mozilla/5.0 (Linux; Android 15)',
      mediaRecorderMimeType: 'audio/mp4',
    }),
    true
  );
});

test('wav bytes identify a mono PCM file at the capture sample rate', async () => {
  const wav = encodeMonoWav([Float32Array.from([0, 1, -1])], 16000);
  const bytes = new Uint8Array(await wav.arrayBuffer());
  const view = new DataView(bytes.buffer);

  assert.equal(wav.type, 'audio/wav');
  assert.equal(ascii(bytes, 0, 4), 'RIFF');
  assert.equal(ascii(bytes, 8, 4), 'WAVE');
  assert.equal(view.getUint16(22, true), 1);
  assert.equal(view.getUint32(24, true), 16000);
  assert.equal(view.getInt16(44, true), 0);
  assert.equal(view.getInt16(46, true), 0x7fff);
  assert.equal(view.getInt16(48, true), -0x8000);
});

function ascii(bytes: Uint8Array, offset: number, length: number) {
  return String.fromCharCode(...bytes.slice(offset, offset + length));
}

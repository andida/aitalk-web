import assert from 'node:assert/strict';
import test from 'node:test';

import { createSpeechConnection } from './speech-connection';

test('preconnect is bodyless and throttled by both warmups and real uploads', async (t) => {
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  const request = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('offline');
  });
  const session = createSpeechConnection();
  const controller = new AbortController();
  session.warm(controller.signal);
  session.warm(controller.signal);
  assert.equal(request.mock.callCount(), 1);
  assert.deepEqual(request.mock.calls[0].arguments, [
    '/api/aitalk/speech-to-text',
    {
      method: 'HEAD',
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    },
  ]);
  now = 23000;
  session.upload();
  now = 50000;
  session.warm(controller.signal);
  assert.equal(request.mock.callCount(), 1);
  now = 54000;
  session.warm(controller.signal);
  assert.equal(request.mock.callCount(), 2);
  controller.abort();
  now = 100000;
  session.warm(controller.signal);
  assert.equal(request.mock.callCount(), 2);
});

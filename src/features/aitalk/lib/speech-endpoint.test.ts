import assert from 'node:assert/strict';
import test from 'node:test';

import { speechEndpoint } from './speech-endpoint';

test('silence, quiet background noise and brief taps never arm auto-send', () => {
  const detect = speechEndpoint();
  for (let i = 0; i < 300; i++) {
    assert.equal(detect(i % 20 < 2 ? 0.1 : 0.004), 'waiting');
  }
});

test('the end of speech requires 1.2 seconds of uninterrupted quiet', () => {
  const detect = speechEndpoint();
  for (let i = 0; i < 4; i++) assert.equal(detect(0.04), 'waiting');
  assert.equal(detect(0.04), 'speech');
  for (let i = 0; i < 29; i++) assert.equal(detect(0), 'speech');
  assert.equal(detect(0.03), 'speech');
  for (let i = 0; i < 29; i++) assert.equal(detect(0), 'speech');
  assert.equal(detect(0), 'send');
});

test('a new recording cannot inherit speech or silence from the last one', () => {
  const previous = speechEndpoint();
  for (let i = 0; i < 10; i++) previous(0.025);
  const current = speechEndpoint();
  for (let i = 0; i < 40; i++) assert.equal(current(0), 'waiting');
});

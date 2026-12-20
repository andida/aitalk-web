import assert from 'node:assert/strict';
import test from 'node:test';

import { speechEndpoint } from './speech-endpoint';

test('silence, quiet background noise and brief taps never arm auto-send', () => {
  const detect = speechEndpoint();
  for (let i = 0; i < 300; i++) {
    assert.equal(detect(i % 20 < 2 ? 0.1 : 0.004), 'waiting');
  }
});

test('a mid-sentence pause keeps the longer allowance for hesitant speech', () => {
  const detect = speechEndpoint();
  for (let i = 0; i < 4; i++) assert.equal(detect(0.04), 'waiting');
  assert.equal(detect(0.04), 'speech');
  for (let i = 0; i < 17; i++) assert.equal(detect(0), 'speech');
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

test('fluent answers finish after 720ms, shorter utterances get 960ms', () => {
  for (const [frames, quiet] of [
    [22, 18],
    [6, 24],
  ]) {
    const detect = speechEndpoint();
    for (let i = 0; i < frames; i++) detect(0.04);
    for (let i = 1; i < quiet; i++) assert.equal(detect(0), 'speech');
    assert.equal(detect(0), 'send');
  }
});

test('continuous mode trims sustained turns but keeps pauses and short answers safe', () => {
  for (const [frames, pause, expected] of [
    [30, 0, 14],
    [26, 8, 30],
    [8, 0, 24],
    [22, 0, 18],
  ]) {
    const detect = speechEndpoint(true);
    for (let i = 0; i < frames; i++) detect(0.05);
    for (let i = 0; i < pause; i++) assert.equal(detect(0), 'speech');
    if (pause) detect(0.045);
    for (let i = 1; i < expected; i++) assert.equal(detect(0), 'speech');
    assert.equal(detect(0), 'send');
  }
});

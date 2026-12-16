import assert from 'node:assert/strict';
import test from 'node:test';

import {
  addSuggestedReply,
  nearLatest,
  recordingGesture,
  recordingTime,
  speechSpeed,
} from './practice-controls';

test('a tap keeps recording, hold previews, cancel wins even for a short press', () => {
  assert.equal(recordingGesture(299, 0, false), 'continue');
  assert.equal(recordingGesture(300, 55, false), 'review');
  assert.equal(recordingGesture(90, 56, false), 'discard');
  assert.equal(recordingGesture(5000, 0, true), 'discard');
});
test('recording clock and permitted playback speeds', () => {
  assert.equal(recordingTime(0), '00:00');
  assert.equal(recordingTime(61.9), '01:01');
  assert.equal(recordingTime(600), '10:00');
  for (const rate of ['0.6', '0.8', '1', '1.2'])
    assert.equal(speechSpeed(rate), rate);
  for (const rate of ['0', '-1', '3', '']) assert.equal(speechSpeed(rate), '1');
});
test('auto-follow stays off when looking at an earlier message', () => {
  assert.equal(
    nearLatest({ scrollTop: 5, clientHeight: 520, scrollHeight: 670 }),
    false
  );
  assert.equal(
    nearLatest({ scrollTop: 120, clientHeight: 520, scrollHeight: 670 }),
    true
  );
  assert.equal(
    nearLatest({ scrollTop: 0, clientHeight: 520, scrollHeight: 400 }),
    true
  );
});

test('selecting a suggested reply preserves unsent text and avoids repeat insertion', () => {
  const example = "I'm Sam.";
  assert.equal(addSuggestedReply('', example), example);
  assert.equal(addSuggestedReply('Hello!', example), "Hello! I'm Sam.");
  assert.equal(addSuggestedReply('Hello!\n', example), "Hello!\nI'm Sam.");
  assert.equal(addSuggestedReply(example, example), example);
  const multiline = "Hello!\nI'm Sam.";
  assert.equal(addSuggestedReply(multiline, example), multiline);
  assert.equal(
    addSuggestedReply("Hello! I'm Sam.", example),
    "Hello! I'm Sam."
  );
});

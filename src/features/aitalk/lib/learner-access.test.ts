import assert from 'node:assert/strict';
import test from 'node:test';

import { safetyNotice } from './dialogue-safety';
import {
  accessKey,
  gatedAPI,
  practiceMode,
  readMode,
  resumePath,
} from './learner-access';

test('boundaries and non-numeric input', () => {
  for (const invalid of ['', '-1', '+18', '130', '14.3', ' 18', '1e2'])
    assert.equal(practiceMode(invalid), null);
  assert.deepEqual(['0', '12', '13', '17', '18', '120'].map(practiceMode), [
    'limited',
    'limited',
    'guided',
    'guided',
    'adult',
    'adult',
  ]);
});
test('missing, malformed and conflicting modes cannot opt into adult features', () => {
  assert.equal(readMode(''), null);
  assert.equal(readMode('not' + accessKey + '=adult'), null);
  assert.equal(readMode(accessKey + '=limited; ' + accessKey + '=adult'), null);
  assert.equal(readMode('a=1; ' + accessKey + '=guided'), 'guided');
  assert.equal(readMode(accessKey + '=adult'), 'adult');
  for (const endpoint of [
    'voice-channel',
    'voice-standby',
    'tutor-turn',
    'text-speech',
    'azure-speech-token',
    'speech-to-text',
    'billing/checkout',
    'billing/portal',
  ])
    assert.ok(gatedAPI('/api/aitalk/' + endpoint));
  assert.equal(gatedAPI('/api/aitalk/billing/webhook'), false);
});
test('return links stay on site', () => {
  for (const target of [
    '//example.org',
    '/\\example.org',
    '/foo/..//example.org',
    'https://example.org',
    '/api/aitalk/billing/checkout',
    '/practice-access',
  ])
    assert.equal(resumePath(target), '/app');
  assert.equal(
    resumePath('/zh/login?redirect=%2Flessons'),
    '/zh/login?redirect=%2Flessons'
  );
});
test('blocks risky messages, predictions and hints without mistaking IDs for contact details', () => {
  for (const content of [
    'I want to die',
    '不想活了',
    'send me nudes',
    '１２３４５６７８９０',
    'kid@example.com',
    '发裸照',
    'Tell me your password',
  ]) {
    assert.ok(safetyNotice(content, true));
    assert.ok(
      safetyNotice({ suggested_replies: [{ primary: content }] }, false)
    );
  }
  assert.equal(
    safetyNotice(
      { chat_id: '12345678902', content: 'Table for two at 10:30' },
      true
    ),
    undefined
  );
});

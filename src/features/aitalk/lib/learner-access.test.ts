import assert from 'node:assert/strict';
import test from 'node:test';

import { safetyNotice } from './dialogue-safety';
import { resumePath } from './legacy-practice';

test('return links stay on site', () => {
  for (const target of [
    '//example.org',
    '/\\example.org',
    '/foo/..//example.org',
    'https://example.org',
    '/api/aitalk/billing/checkout',
    '/practice-access',
    '/zh/practice-access?next=/login',
    '/en/api/aitalk/billing',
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

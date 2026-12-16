import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isQuotaExceeded,
  membershipLabel,
  membershipSnapshot,
  quotaResponse,
} from './membership';

test('membership comes from explicit backend status, not a default', () => {
  assert.equal(membershipLabel({ vip_status: 'active' }, 'en'), 'Active');
  assert.equal(membershipLabel({ vipStatus: 'expired' }, 'en'), 'Expired');
  assert.equal(membershipLabel({ vip_status: 'active' }, 'zh'), '会员有效');
});

test('missing, failed and unrecognized membership never claim expiry or access', () => {
  for (const usage of [
    null,
    undefined,
    {},
    { vip_status: '' },
    { vip_status: 'premium' },
  ]) {
    assert.equal(
      membershipLabel(usage, 'en'),
      'Unable to confirm — refresh later'
    );
  }
});

test('canonical backend field takes precedence over legacy camelCase', () => {
  assert.equal(
    membershipLabel({ vip_status: 'expired', vipStatus: 'active' }, 'en'),
    'Expired'
  );
});

test('membership refresh exposes only the signed-in account and validated fields', () => {
  const row = {
    user_id: 'sam',
    vip_status: 'expired',
    balance: 0,
    receipt: 'private',
  };
  const unknown = { vip_status: null, balance: null };
  assert.deepEqual(membershipSnapshot([row], 'sam'), {
    vip_status: 'expired',
    balance: 0,
  });
  for (const rows of [
    null,
    [],
    [row, row],
    [{ ...row, user_id: 'someone else' }],
    [{ vip_status: 'active' }],
  ]) {
    assert.deepEqual(membershipSnapshot(rows, 'sam'), unknown);
  }
  assert.deepEqual(
    membershipSnapshot([{ ...row, balance: -1, vip_status: 'pending' }], 'sam'),
    unknown
  );
});
test('AI quota is distinct from server outages and normal tutor text', async () => {
  for (const payload of [
    { error: { code: '100001' } },
    { code: 100001 },
    { choices: [{ message: { content: 'free count is 0' } }] },
    { reply: 'free count is 0' },
    'free count is 0',
  ]) {
    assert.equal(isQuotaExceeded(payload), true);
    assert.equal(
      await quotaResponse(Response.json(payload, { status: 403 })),
      true
    );
  }
  assert.equal(await quotaResponse(new Response(null, { status: 402 })), true);
  assert.equal(
    await quotaResponse(new Response('Unavailable', { status: 503 })),
    false
  );
  for (const payload of [
    null,
    { reply: 'My free count is 0.' },
    { error: { code: 429 } },
    'hello',
  ]) {
    assert.equal(isQuotaExceeded(payload), false);
  }
});

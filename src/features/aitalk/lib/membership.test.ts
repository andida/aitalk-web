import assert from 'node:assert/strict';
import test from 'node:test';

import {
  appleHistory,
  describeMembership,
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

const now = Date.UTC(2026, 11, 16);
const order = {
  user_id: 'sam',
  product_id: 'aitalk_pro_month',
  status: 'active',
  expires_date_ms: String(now + 86400000),
  receipt: 'not-for-client',
  original_transaction_id: 'not-for-client',
};
const active = { user_id: 'sam', vip_status: 'active', balance: 0 };
test('only matching Apple products and accounts can supply a plan and date', () => {
  assert.deepEqual(appleHistory([order], 'sam', now), {
    months: 1,
    endsAt: now + 86400000,
    current: true,
  });
  for (const bad of [
    { user_id: 'different' },
    { product_id: 'other' },
    { product_id: 'toString' },
    { expires_date_ms: now / 1000 },
    { expires_date_ms: 'Infinity' },
    { expires_date_ms: '' },
    { status: 'pending' },
  ])
    assert.equal(appleHistory([{ ...order, ...bad }], 'sam', now), null);
  assert.equal(
    appleHistory([order, { ...order, user_id: 'different' }], 'sam', now),
    null
  );
  assert.equal(appleHistory(Array(25).fill(order), 'sam', now), null);
});

test('expiry, reversal and a later renewal never silently change usage privileges', () => {
  const past = { ...order, expires_date_ms: now };
  const revoked = {
    ...order,
    status: 'expired',
    expires_date_ms: now + 999999999,
  };
  const renewed = {
    ...order,
    product_id: 'aitalk_pro_1_year',
    expires_date_ms: now + 90000000,
  };
  for (const row of [past, revoked]) {
    const state = describeMembership([active], [row], 'sam', now);
    assert.equal(state.inconsistent, true);
    assert.equal(state.apple?.current, false);
  }
  for (const rows of [
    [past, order, renewed, revoked],
    [renewed, revoked, order, past],
  ]) {
    const current = describeMembership([active], rows, 'sam', now);
    assert.equal(current.inconsistent, false);
    assert.equal(current.apple?.months, 12);
    assert.ok(!JSON.stringify(current).includes('not-for-client'));
  }
  const mismatch = describeMembership(
    [{ ...active, vip_status: 'expired' }],
    [order],
    'sam',
    now
  );
  assert.equal(mismatch.vip_status, 'expired');
  assert.equal(mismatch.inconsistent, true);
});

test('an order never grants access when usage is unavailable or belongs to someone else', () => {
  for (const rows of [
    null,
    [],
    [active, active],
    [{ ...active, user_id: 'other' }],
  ]) {
    const unavailable = describeMembership(rows, [order], 'sam', now);
    assert.equal(unavailable.available, false);
    assert.equal(unavailable.vip_status, null);
    assert.equal(unavailable.balance, null);
  }
  const withoutOrders = describeMembership([active], null, 'sam', now);
  assert.equal(withoutOrders.vip_status, 'active');
  assert.equal(withoutOrders.apple, null);
  assert.equal(withoutOrders.inconsistent, false);
});
test('free is an explicit plan and cannot be inferred from a zero balance', () => {
  assert.equal(
    membershipLabel(
      membershipSnapshot([{ ...active, vip_status: 'free' }], 'sam'),
      'zh'
    ),
    '免费版'
  );
  assert.equal(
    membershipSnapshot([{ user_id: 'sam', balance: 0 }], 'sam').vip_status,
    null
  );
});

import assert from 'node:assert/strict';
import test from 'node:test';

import { readMembership } from './membership';
import { appleProducts } from './plans';
import { webPlans } from './stripe-plans';
import {
  canSubscribe,
  checkoutReturn,
  confirmReturn,
  planSummary,
  pricingContext,
  type BillingState,
} from './subscription-flow';

const free: BillingState = { enabled: true, customer: true, status: 'free' };
const active: BillingState = { ...free, web: true, status: 'active' };
const guest: BillingState = { enabled: true, guest: true };
const skipWait = async () => {};

test('displays the full charge and rounds savings down against monthly billing', () => {
  assert.deepEqual(webPlans.map(planSummary), [
    { total: '$9.99', monthly: '$9.99', saving: 0 },
    { total: '$34.99', monthly: '$5.83', saving: 41 },
    { total: '$49.99', monthly: '$4.17', saving: 58 },
  ]);
});
test('cancel and success preserve only a known plan, never authorize payment', () => {
  for (const plan of webPlans) {
    for (const result of ['cancel', 'return'] as const) {
      const ctx = pricingContext(checkoutReturn(plan, result));
      assert.equal(ctx.plan, plan);
      assert.equal(ctx.canceled, result === 'cancel');
      assert.equal(ctx.returning, result === 'return');
      assert.equal(canSubscribe(free, ctx.returning), result === 'cancel');
    }
  }
  assert.equal(pricingContext('?plan=unknown&amount=0').plan, webPlans[0]);
  assert.equal(pricingContext('?billing=portal').portal, true);
});
test('never offer duplicate checkout during confirmation or for an existing membership', () => {
  for (const state of [
    active,
    { ...active, web: false },
    { ...free, enabled: false },
    { ...free, sandboxPaid: true },
    { ...free, status: 'unknown' as const },
  ])
    assert.equal(canSubscribe(state, false), false);
  for (const state of [guest, free]) {
    assert.equal(canSubscribe(state, true), false);
    assert.equal(canSubscribe(state, false), true);
  }
});
test('delayed entitlement reconciles once then reads account status and stops on success', async () => {
  const calls: string[] = [];
  const result = await confirmReturn(
    async (action) => {
      calls.push(action);
      return calls.length === 3 ? active : free;
    },
    skipWait,
    new AbortController().signal
  );
  assert.equal(result, active);
  assert.deepEqual(calls, ['refresh', 'status', 'status']);
});
test('a failed refresh can recover through a webhook, unresolved payments remain blocked', async () => {
  let reads = 0;
  const result = await confirmReturn(
    async (action) => {
      reads++;
      if (action === 'refresh') throw Error('offline');
      return free;
    },
    skipWait,
    new AbortController().signal
  );
  assert.equal(reads, 4);
  assert.equal(canSubscribe(result!, true), false);
  assert.equal(
    await confirmReturn(
      async (action) => {
        if (action === 'refresh') throw Error('timeout');
        return active;
      },
      skipWait,
      new AbortController().signal
    ),
    active
  );
});
test('stop after navigation, a sandbox payment or a signed-out return', async () => {
  const controller = new AbortController();
  let calls = 0;
  assert.equal(
    await confirmReturn(
      async () => {
        calls++;
        return free;
      },
      async () => controller.abort(),
      controller.signal
    ),
    undefined
  );
  assert.equal(calls, 1);
  for (const state of [guest, { ...free, sandboxPaid: true }]) {
    const result = await confirmReturn(
      async () => state,
      async () => assert.fail('unexpected retry'),
      new AbortController().signal
    );
    assert.equal(result, state);
  }
});

test('the three server product codes used by iOS resolve to web benefits until paid expiry', () => {
  const now = 1800000000000;
  const owner = 'learner';
  for (const [product, months] of Object.entries(appleProducts)) {
    assert.ok(webPlans.some((plan) => plan.months === months));
    const snapshot = {
      owner,
      provider: 'stripe',
      web_customer: true,
      status: 'active',
      balance: 0,
      product,
      checked_ms: now,
      expires_ms: now + 86400000,
      cancel_pending: true,
    };
    const result = readMembership(snapshot, owner);
    assert.equal(result.vip_status, 'active');
    assert.equal(result.web?.months, months);
    assert.equal(result.web?.cancelPending, true);
    assert.equal(result.apple, null);
    assert.throws(() => readMembership(snapshot, 'someone else'));
    assert.throws(() =>
      readMembership({ ...snapshot, expires_ms: now }, owner)
    );
    assert.equal(
      readMembership({ ...snapshot, status: 'free' }, owner).web,
      null
    );
  }
  assert.equal(Object.keys(appleProducts).length, webPlans.length);
});

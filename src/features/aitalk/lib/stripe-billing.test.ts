import assert from 'node:assert/strict';
import test from 'node:test';
import Stripe from 'stripe';

import {
  entitlement,
  matchesCheckout,
  matchesPrice,
  usdCheckout,
} from '../billing/access';
import { eventCustomer, verifyEvent } from '../billing/events';
import { readMembership } from './membership';
import { billingSettings, webPlan, webPlans } from './stripe-plans';

const env = {
  SUPABASE_SERVICE_ROLE_KEY: 'local-test',
  AITALK_STRIPE_MODE: 'test',
  AITALK_STRIPE_SECRET_KEY: 'sk_test_fake',
  AITALK_STRIPE_WEBHOOK_SECRET: 'whsec_test',
  AITALK_STRIPE_PRICE_MONTH: 'price_M',
  AITALK_STRIPE_PRICE_HALF: 'price_H',
  AITALK_STRIPE_PRICE_YEAR: 'price_Y',
  AITALK_STRIPE_TEST_USER: 'sam',
  AITALK_STRIPE_PORTAL: 'bpc_Test',
};
const config = billingSettings(env)!;
test('checkout fixes USD and never resumes an older or converted session', () => {
  assert.deepEqual(usdCheckout, {
    currency: 'usd',
    adaptive_pricing: { enabled: false },
  });
  for (const plan of webPlans) {
    const id = config.prices[plan.key];
    const session = {
      ...usdCheckout,
      amount_total: plan.amount,
      metadata: { price: id, currency_policy: 'fixed_usd' },
    };
    assert.ok(matchesCheckout(session, plan, id));
    const invalid: Partial<Parameters<typeof matchesCheckout>[0]>[] = [
      { currency: 'jpy' },
      { amount_total: plan.amount + 1 },
      { adaptive_pricing: { enabled: true } },
      { metadata: { price: id } },
      { metadata: { price: 'price_other', currency_policy: 'fixed_usd' } },
    ];
    for (const diff of invalid)
      assert.equal(matchesCheckout({ ...session, ...diff }, plan, id), false);
  }
});
test('billing stays off with incomplete, inconsistent or mixed-mode configuration', () => {
  assert.equal(config.enabled, false);
  assert.equal(
    billingSettings({ ...env, AITALK_STRIPE_CHECKOUT: 'on' })?.enabled,
    true
  );
  for (const change of [
    { AITALK_STRIPE_TEST_USER: '' },
    { AITALK_STRIPE_MODE: 'live' },
    { AITALK_STRIPE_SECRET_KEY: 'sk_live_wrong' },
    { AITALK_STRIPE_PRICE_MONTH: 'price_Y' },
    { AITALK_STRIPE_TEST_ORIGIN: 'https://untrusted.example' },
    { AITALK_STRIPE_WEBHOOK_SECRET: '' },
    { AITALK_STRIPE_PORTAL: '' },
  ])
    assert.equal(billingSettings({ ...env, ...change }), null);
  for (const invalid of [null, {}, 1, 'aitalk_pro_month', '__proto__', 'free'])
    assert.equal(webPlan(invalid), undefined);
  assert.deepEqual(
    webPlans.map((p) => [p.months, p.amount]),
    [
      [1, 999],
      [6, 3499],
      [12, 4999],
    ]
  );
});
const price = {
  id: 'price_M',
  livemode: false,
  currency: 'usd',
  unit_amount: 999,
  recurring: { usage_type: 'licensed', interval: 'month', interval_count: 1 },
} as Stripe.Price;
test('server verifies amount, currency, mode and billing interval before checkout', () => {
  assert.equal(matchesPrice(price, webPlans[0], config), true);
  for (const change of [
    { currency: 'cny' },
    { unit_amount: 1 },
    { livemode: true },
    { recurring: { ...price.recurring, interval_count: 12 } },
  ])
    assert.equal(
      matchesPrice(
        { ...price, ...change } as Stripe.Price,
        webPlans[0],
        config
      ),
      false
    );
});
test('Stripe SDK rejects forged, stale and wrong-mode webhook events', async () => {
  const stripe = new Stripe(env.AITALK_STRIPE_SECRET_KEY);
  const secret = config.signing;
  const raw = JSON.stringify({
    id: 'evt_fake',
    type: 'invoice.paid',
    livemode: false,
    data: { object: { customer: 'cus_bound' } },
  });
  const header = stripe.webhooks.generateTestHeaderString({
    payload: raw,
    secret,
  });
  const event = await verifyEvent(stripe, raw, header, secret, false);
  assert.equal(await eventCustomer(stripe, event), 'cus_bound');
  await assert.rejects(verifyEvent(stripe, raw + ' ', header, secret, false));
  await assert.rejects(verifyEvent(stripe, raw, header, secret, true));
  await assert.rejects(
    verifyEvent(
      stripe,
      raw,
      stripe.webhooks.generateTestHeaderString({
        payload: raw,
        secret,
        timestamp: 123456789,
      }),
      secret,
      false
    )
  );
});
const now = Math.floor(Date.now() / 1000);
const invoice = {
  id: 'in_paid',
  status: 'paid',
  amount_paid: 999,
  customer: 'cus_bound',
  livemode: false,
  currency: 'usd',
  parent: { subscription_details: { subscription: 'sub_1' } },
  lines: {
    data: [
      {
        parent: {
          subscription_item_details: {
            subscription_item: 'si_A',
            proration: false,
          },
        },
        pricing: { price_details: { price: price.id } },
        period: { start: now - 10, end: now + 1000 },
      },
    ],
  },
};
const sub = {
  id: 'sub_1',
  customer: 'cus_bound',
  livemode: false,
  status: 'active',
  metadata: { aitalk_user: 'sam' },
  latest_invoice: invoice,
  items: {
    data: [{ id: 'si_A', quantity: 1, price, current_period_end: now + 2000 }],
  },
};
const charge = {
  amount_captured: 999,
  amount_refunded: 0,
  paid: true,
  captured: true,
  refunded: false,
  livemode: false,
  currency: 'usd',
  customer: 'cus_bound',
};
function resolve(changes: object = {}, tx: object = {}) {
  const stripe = {
    invoicePayments: {
      list: async () => ({
        data: [
          {
            payment: {
              type: 'payment_intent',
              payment_intent: { latest_charge: 'ch_1' },
            },
          },
        ],
      }),
    },
    charges: { retrieve: async () => ({ ...charge, ...tx }) },
    disputes: { list: async () => ({ data: [{ status: 'lost' }] }) },
  } as unknown as Stripe;
  return entitlement(stripe, config, 'cus_bound', 'sam', {
    ...sub,
    ...changes,
  } as unknown as Stripe.Subscription);
}
test('subscription access ends at the earliest paid boundary and honors scheduled cancellation', async () => {
  assert.deepEqual(await resolve({ cancel_at_period_end: true }), {
    plan_months: 1,
    subscription_id: 'sub_1',
    paid_until: (now + 1000) * 1000,
    cancel_pending: true,
  });
  assert.equal(
    (await resolve({ cancel_at: now + 10 }))?.paid_until,
    (now + 10) * 1000
  );
  assert.equal((await resolve({}, { amount_refunded: 50 }))?.plan_months, 1);
});
test('no access from stale checkout, unpaid, refunded, disputed, foreign or expired records', async () => {
  for (const change of [
    { metadata: { aitalk_user: 'other' } },
    { customer: 'cus_other' },
    { status: 'past_due' },
    { status: 'canceled' },
    { status: 'incomplete' },
    { cancel_at: now - 1 },
    { latest_invoice: { ...invoice, status: 'open' } },
    { latest_invoice: { ...invoice, amount_paid: 0 } },
    { latest_invoice: { ...invoice, customer: 'cus_other' } },
  ])
    assert.equal(await resolve(change), null);
  for (const tx of [
    { paid: false },
    { refunded: true },
    { amount_refunded: 999 },
    { disputed: true },
    { customer: 'cus_other' },
  ])
    assert.equal(await resolve({}, tx), null);
});
test('membership is scoped to the signed-in learner and distinguishes web from Apple', () => {
  const row = {
    owner: 'sam',
    checked_ms: now * 1000,
    expires_ms: (now + 60) * 1000,
    product: 'aitalk_pro_month',
    status: 'active',
    provider: 'stripe',
    web_customer: true,
    cancel_pending: true,
    customer_id: 'private',
  };
  const membership = readMembership(row, 'sam');
  assert.equal(membership.web?.cancelPending, true);
  assert.equal(membership.apple, null);
  assert.equal(JSON.stringify(membership).includes('private'), false);
  assert.throws(() => readMembership(row, 'other'));
  assert.equal(
    readMembership({ ...row, provider: 'apple' }, 'sam').apple?.current,
    true
  );
  assert.throws(() =>
    readMembership({ ...row, expires_ms: now * 1000 }, 'sam')
  );
});

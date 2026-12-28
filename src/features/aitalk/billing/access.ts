import type Stripe from 'stripe';

import {
  webPlans,
  type BillingSettings,
  type WebPlan,
} from '../lib/stripe-plans';

// Keep the price shown at checkout consistent with the paid invoice we verify.
export const usdCheckout = {
  currency: 'usd',
  adaptive_pricing: { enabled: false },
} as const;

export function matchesCheckout(
  session: Pick<
    Stripe.Checkout.Session,
    'currency' | 'amount_total' | 'adaptive_pricing' | 'metadata'
  >,
  plan: WebPlan,
  price: string
) {
  return (
    session.currency === usdCheckout.currency &&
    session.amount_total === plan.amount &&
    session.metadata?.price === price &&
    session.metadata?.currency_policy === 'fixed_usd' &&
    session.adaptive_pricing?.enabled !== true
  );
}

export function matchesPrice(
  price: Stripe.Price,
  plan: WebPlan,
  config: BillingSettings
) {
  const recurring = price.recurring;
  return (
    price.id === config.prices[plan.key] &&
    price.livemode === config.live &&
    price.currency === 'usd' &&
    price.unit_amount === plan.amount &&
    recurring?.usage_type === 'licensed' &&
    ((recurring.interval === 'month' &&
      recurring.interval_count === plan.months) ||
      (recurring.interval === 'year' &&
        recurring.interval_count === 1 &&
        plan.months === 12))
  );
}

export const objectId = (x: string | { id: string } | null | undefined) =>
  typeof x === 'string' ? x : x?.id;
export const isOngoing = (sub: Stripe.Subscription) =>
  !['canceled', 'incomplete_expired'].includes(sub.status);

async function paidCharge(
  stripe: Stripe,
  invoice: Stripe.Invoice,
  customer: string
) {
  const rows = await stripe.invoicePayments.list({
    invoice: invoice.id!,
    status: 'paid',
    limit: 2,
    expand: ['data.payment.payment_intent'],
  });
  if (rows.data.length !== 1 || rows.has_more) return false;
  const { payment } = rows.data[0];
  const pi = payment.payment_intent;
  const chargeId =
    payment.type === 'charge'
      ? objectId(payment.charge)
      : objectId(
          (typeof pi === 'string'
            ? await stripe.paymentIntents.retrieve(pi)
            : pi
          )?.latest_charge
        );
  if (!chargeId) return false;
  const charge = await stripe.charges.retrieve(chargeId);
  if (
    !charge.paid ||
    !charge.captured ||
    charge.refunded ||
    charge.amount_refunded >= charge.amount_captured ||
    charge.currency !== 'usd' ||
    charge.livemode !== invoice.livemode ||
    objectId(charge.customer) !== customer
  )
    return false;
  if (charge.disputed) {
    const disputes = await stripe.disputes.list({
      charge: charge.id,
      limit: 10,
    });
    return (
      !disputes.has_more &&
      disputes.data.length > 0 &&
      disputes.data.every(
        (d) => d.status === 'won' || d.status === 'warning_closed'
      )
    );
  }
  return true;
}

// Read current Stripe state, not event payloads or the checkout return URL.
// A pending cancellation keeps only the already paid period.
export async function entitlement(
  stripe: Stripe,
  config: BillingSettings,
  customer: string,
  owner: string,
  sub: Stripe.Subscription
) {
  const line = sub.items.data[0];
  if (
    !line ||
    sub.items.data.length !== 1 ||
    sub.items.has_more ||
    line.quantity !== 1 ||
    sub.metadata.aitalk_user !== owner ||
    objectId(sub.customer) !== customer ||
    sub.livemode !== config.live ||
    sub.status !== 'active' ||
    sub.pause_collection ||
    !sub.latest_invoice
  )
    return null;
  const plan = webPlans.find((p) => matchesPrice(line.price, p, config));
  if (!plan) return null;
  const invoice =
    typeof sub.latest_invoice === 'string'
      ? await stripe.invoices.retrieve(sub.latest_invoice)
      : sub.latest_invoice;
  const paid = invoice.lines.data.find(
    (l) =>
      l.pricing?.price_details?.price === line.price.id &&
      l.parent?.subscription_item_details?.subscription_item === line.id &&
      !l.parent.subscription_item_details.proration
  );
  if (
    !paid ||
    invoice.status !== 'paid' ||
    invoice.livemode !== config.live ||
    invoice.currency !== 'usd' ||
    invoice.amount_paid < plan.amount ||
    objectId(invoice.customer) !== customer ||
    objectId(invoice.parent?.subscription_details?.subscription) !== sub.id
  )
    return null;
  const end =
    Math.min(
      paid.period.end,
      line.current_period_end,
      sub.cancel_at ?? Infinity
    ) * 1000;
  if (
    !Number.isSafeInteger(end) ||
    end <= Date.now() ||
    paid.period.start * 1000 > Date.now() ||
    !(await paidCharge(stripe, invoice, customer))
  )
    return null;
  return {
    subscription_id: sub.id,
    plan_months: plan.months,
    paid_until: end,
    cancel_pending: Boolean(sub.cancel_at_period_end || sub.cancel_at),
  };
}

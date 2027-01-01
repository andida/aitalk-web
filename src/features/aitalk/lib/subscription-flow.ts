import { webPlan, webPlans, type WebPlan } from './stripe-plans';

export type BillingState = {
  enabled: boolean;
  guest?: boolean;
  status?: 'active' | 'free' | 'unknown';
  customer?: boolean;
  web?: boolean;
  endsAt?: number;
  cancelPending?: boolean;
  sandbox?: boolean;
  sandboxPaid?: boolean;
};

export function planSummary(plan: WebPlan) {
  const baseline = webPlans[0].amount * plan.months;
  return {
    total: '$' + (plan.amount / 100).toFixed(2),
    monthly: '$' + (Math.round(plan.amount / plan.months) / 100).toFixed(2),
    saving: Math.max(
      0,
      Math.floor((100 * (baseline - plan.amount)) / baseline)
    ),
  };
}

export function pricingContext(search: string) {
  const params = new URLSearchParams(search);
  const billing = params.get('billing');
  return {
    plan: webPlan(params.get('plan')) ?? webPlans[0],
    returning: billing === 'return',
    canceled: billing === 'cancel',
    portal: billing === 'portal',
  };
}

export function checkoutReturn(plan: WebPlan, result: 'return' | 'cancel') {
  return '?billing=' + result + '&plan=' + plan.key;
}

export function canSubscribe(state: BillingState, returning: boolean) {
  return Boolean(
    !returning &&
      state.enabled &&
      !state.sandboxPaid &&
      (state.guest || state.status === 'free')
  );
}

// Only the first read reconciles Stripe. Give the webhook time to arrive
// using the account's read-only status endpoint. Never retry a purchase.
export async function confirmReturn(
  read: (action: 'refresh' | 'status') => Promise<BillingState>,
  wait: (ms: number) => Promise<void>,
  signal: AbortSignal
) {
  const delays = [0, 850, 1700, 3000];
  for (const [index, delay] of delays.entries()) {
    if (delay) await wait(delay);
    if (signal.aborted) return;
    try {
      const result = await read(delay ? 'status' : 'refresh');
      if (
        result.status === 'active' ||
        result.sandboxPaid ||
        result.guest ||
        !result.customer
      )
        return result;
      if (index === delays.length - 1) return result;
    } catch (error) {
      if (signal.aborted) return;
      if (index === delays.length - 1) throw error;
    }
  }
}

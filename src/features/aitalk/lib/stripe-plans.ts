// Separate from StoreKit product IDs and from the template's checkout routes.
export const webPlans = [
  { key: 'month', months: 1, amount: 999 },
  { key: 'half', months: 6, amount: 3499 },
  { key: 'year', months: 12, amount: 4999 },
] as const;
export type WebPlan = (typeof webPlans)[number];
export function webPlan(key: unknown) {
  return webPlans.find((plan) => plan.key === key);
}

export function billingSettings(env: Record<string, string | undefined>) {
  const secret = env.AITALK_STRIPE_SECRET_KEY;
  const signing = env.AITALK_STRIPE_WEBHOOK_SECRET;
  const prices = {
    month: env.AITALK_STRIPE_PRICE_MONTH ?? '',
    half: env.AITALK_STRIPE_PRICE_HALF ?? '',
    year: env.AITALK_STRIPE_PRICE_YEAR ?? '',
  };
  const portal = env.AITALK_STRIPE_PORTAL;
  const live = env.AITALK_STRIPE_MODE === 'live';
  const testOwner = env.AITALK_STRIPE_TEST_USER;
  if (
    !secret ||
    !signing?.startsWith('whsec_') ||
    !env.SUPABASE_SERVICE_ROLE_KEY ||
    (!live && (env.AITALK_STRIPE_MODE !== 'test' || !testOwner)) ||
    !new RegExp('^(sk|rk)_' + (live ? 'live' : 'test') + '_').test(secret) ||
    !Object.values(prices).every((id) => /^price_[a-zA-Z0-9]+$/.test(id)) ||
    new Set(Object.values(prices)).size !== 3 ||
    !portal?.startsWith('bpc_')
  )
    return null;
  const origin = live
    ? 'https://aitalk.im'
    : env.AITALK_STRIPE_TEST_ORIGIN || 'https://aitalk.im';
  if (
    origin !== 'https://aitalk.im' &&
    !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
  )
    return null;
  return {
    secret,
    signing,
    prices,
    portal,
    live,
    testOwner,
    origin,
    enabled: env.AITALK_STRIPE_CHECKOUT === 'on',
  };
}
export type BillingSettings = NonNullable<ReturnType<typeof billingSettings>>;

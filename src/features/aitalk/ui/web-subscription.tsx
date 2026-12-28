'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, LoaderCircle } from 'lucide-react';

import { webPlans, type WebPlan } from '../lib/stripe-plans';

type BillingState = {
  enabled: boolean;
  guest?: boolean;
  status?: 'active' | 'free' | 'unknown';
  customer?: boolean;
  web?: boolean;
  sandbox?: boolean;
  sandboxPaid?: boolean;
};
const api = '/api/aitalk/billing';

async function callBilling(
  action: 'status' | 'refresh' | 'checkout' | 'portal',
  locale: string,
  plan?: string
) {
  const path = action === 'refresh' || action === 'status' ? '' : '/' + action;
  const response = await fetch(api + path, {
    method: action === 'status' ? 'GET' : 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Aitalk-Billing': '1' },
    body: action === 'status' ? undefined : JSON.stringify({ locale, plan }),
    signal: AbortSignal.timeout(30000),
  });
  const data = await response.json();
  if (!response.ok && !data.error) throw Error('Unavailable');
  return data;
}

export function SubscriptionOptions({
  zh,
  selection,
  onSelect,
  disabled,
}: {
  zh: boolean;
  selection: WebPlan;
  onSelect: (plan: WebPlan) => void;
  disabled: boolean;
}) {
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="mb-2 font-semibold">
        {zh ? '选择订阅周期' : 'Choose a billing cycle'}
      </legend>
      {webPlans.map((plan) => {
        const active = selection.key === plan.key;
        const total = '$' + (plan.amount / 100).toFixed(2);
        return (
          <label
            key={plan.key}
            className={
              'flex min-h-16 cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2 focus-within:ring-2 focus-within:ring-emerald-500 ' +
              (active
                ? 'border-emerald-700 bg-emerald-50 text-emerald-950 shadow-sm'
                : 'border-zinc-300 bg-white/70 text-zinc-950')
            }
          >
            <input
              type="radio"
              name="period"
              checked={active}
              className="sr-only"
              onChange={() => onSelect(plan)}
            />
            <span
              className={
                'grid size-5 shrink-0 place-items-center rounded-full border ' +
                (active
                  ? 'border-emerald-800 bg-emerald-800 text-white'
                  : 'border-zinc-400')
              }
            >
              {active && <Check size={14} aria-hidden />}
            </span>
            <span className="flex-1 text-sm font-semibold">
              {zh
                ? plan.months + ' 个月'
                : plan.months === 1
                  ? '1 month'
                  : plan.months + ' months'}
            </span>
            <span className="text-right tabular-nums">
              <strong>{total}</strong>
              <span className="block text-xs text-zinc-600">
                ${(plan.amount / 100 / plan.months).toFixed(2)}
                {zh ? '/月' : '/mo'}
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

export function WebSubscription({
  zh,
  children,
}: {
  zh: boolean;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<BillingState>();
  const [selection, setSelection] = useState<WebPlan>(webPlans[0]);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [notice, setNotice] = useState('');
  const locale = zh ? 'zh' : 'en';
  const prefix = zh ? '/zh' : '';
  const failure = zh
    ? '暂时无法确认订阅状态，请稍后刷新。如已付款，请勿重复购买。'
    : 'Could not confirm your subscription. Refresh later. If you paid, please don’t buy again.';
  const login = () => {
    location.assign(
      prefix +
        '/login?redirect=' +
        encodeURIComponent('/pricing?plan=' + selection.key)
    );
  };
  useEffect(() => {
    let closed = false;
    const params = new URLSearchParams(location.search);
    const returning = params.get('billing') === 'return';
    async function load() {
      try {
        const value = await callBilling(
          returning || params.get('billing') === 'portal'
            ? 'refresh'
            : 'status',
          locale
        );
        if (closed) return;
        if (value.error) throw Error();
        setState(value);
        setSelection(
          webPlans.find((p) => p.key === params.get('plan')) ?? webPlans[0]
        );
        if (
          returning &&
          !value.guest &&
          value.status !== 'active' &&
          !value.sandboxPaid
        )
          setNotice(failure);
      } catch {
        if (!closed) setNotice(failure);
      }
    }
    void load();
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        lock.current = false;
        setBusy(false);
        void load();
      }
    };
    window.addEventListener('pageshow', restore);
    return () => {
      closed = true;
      window.removeEventListener('pageshow', restore);
    };
  }, [locale, failure]);

  async function open(action: 'checkout' | 'portal') {
    if (lock.current) return;
    if (state?.guest) {
      login();
      return;
    }
    lock.current = true;
    setBusy(true);
    setNotice('');
    try {
      const result = await callBilling(action, locale, selection.key);
      if (result.error === 'login') {
        login();
        return;
      }
      if (result.error === 'existing') {
        const latest = await callBilling('status', locale);
        if (!latest.error) setState(latest);
        setNotice(
          zh
            ? '已有订阅，请先查看订阅状态，避免重复付费。'
            : 'You already have a subscription. Please review it before purchasing again.'
        );
      } else if (result.error === 'busy')
        setNotice(
          zh
            ? '正在打开结账页，请稍等片刻。'
            : 'A checkout is already starting. Try again shortly.'
        );
      else if (result.url) {
        const link = new URL(result.url);
        if (
          link.origin !==
          (action === 'checkout'
            ? 'https://checkout.stripe.com'
            : 'https://billing.stripe.com')
        )
          throw Error();
        location.assign(link.href);
        return;
      } else throw Error();
    } catch {
      setNotice(failure);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (!state || (!state.enabled && !state.customer))
    return (
      <>
        {notice && (
          <p role="status" className="my-3 text-sm">
            {notice}
          </p>
        )}
        {children}
      </>
    );
  const active = state.status === 'active';
  const allow =
    state.enabled &&
    (state.guest || state.status === 'free') &&
    !state.sandboxPaid &&
    !notice;
  const cta =
    'flex w-full items-center justify-center gap-2 min-h-12 rounded-2xl px-3 text-sm font-bold disabled:opacity-60';
  return (
    <div className="my-4 space-y-3">
      {state.sandbox && (
        <p role="status" className="text-sm font-semibold">
          {zh
            ? '测试模式，不会开通正式会员。'
            : 'Test mode. No live membership will be granted.'}
        </p>
      )}
      {active && (
        <p className="text-sm font-semibold" role="status">
          {zh
            ? '你的 Pro 会员已生效，无需重复订阅。'
            : 'Your Pro membership is active.'}
        </p>
      )}
      {state.sandboxPaid && (
        <p role="status">
          {zh ? '测试付款已确认。' : 'Test payment confirmed.'}
        </p>
      )}
      {(notice || state.status === 'unknown') && (
        <div role="status" className="text-sm">
          <p>{notice || failure}</p>
          <a
            href={prefix + '/pricing?billing=portal'}
            className="inline-flex min-h-11 items-center underline"
          >
            {zh ? '重新查看' : 'Check again'}
          </a>
        </div>
      )}
      {allow && (
        <>
          <SubscriptionOptions
            zh={zh}
            selection={selection}
            onSelect={setSelection}
            disabled={busy}
          />
          <p className="text-xs leading-5">
            {zh
              ? '以美元结算，每期自动续订，可在下次续费前取消。已有 Apple 订阅请先恢复购买。'
              : 'Billed in USD. Renews automatically until canceled. Restore any Apple subscription before purchasing.'}
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => open('checkout')}
            className={cta + ' bg-emerald-800 text-white hover:bg-emerald-900'}
          >
            {busy ? (
              <LoaderCircle className="size-4 motion-safe:animate-spin" />
            ) : null}
            {state.guest
              ? zh
                ? '登录后订阅'
                : 'Sign in to subscribe'
              : zh
                ? '继续结账'
                : 'Continue to checkout'}{' '}
            · ${(selection.amount / 100).toFixed(2)}
            <ArrowRight className="size-4" />
          </button>
        </>
      )}
      {state.customer && (
        <button
          type="button"
          disabled={busy}
          onClick={() => open('portal')}
          className={
            cta +
            ' border border-emerald-800 text-emerald-900 dark:text-emerald-200'
          }
        >
          {zh ? '管理网页订阅与账单' : 'Manage web subscription and invoices'}
        </button>
      )}
      {!active &&
        !allow &&
        !state.customer &&
        !notice &&
        state.status !== 'unknown' &&
        children}
    </div>
  );
}

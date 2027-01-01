'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  ArrowRight,
  Check,
  CircleCheck,
  LoaderCircle,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

import { readMode, requireAdultPractice } from '../lib/learner-access';
import { webPlans, type WebPlan } from '../lib/stripe-plans';
import {
  canSubscribe,
  confirmReturn,
  planSummary,
  pricingContext,
  type BillingState,
} from '../lib/subscription-flow';

const api = '/api/aitalk/billing';

async function callBilling(
  action: 'status' | 'refresh' | 'checkout' | 'portal',
  locale: string,
  plan?: string,
  signal?: AbortSignal
) {
  const path = action === 'refresh' || action === 'status' ? '' : '/' + action;
  const timeout = AbortSignal.timeout(action === 'status' ? 8000 : 30000);
  const response = await fetch(api + path, {
    method: action === 'status' ? 'GET' : 'POST',
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', 'X-Aitalk-Billing': '1' },
    body: action === 'status' ? undefined : JSON.stringify({ locale, plan }),
    signal:
      signal && typeof AbortSignal.any === 'function'
        ? AbortSignal.any([timeout, signal])
        : timeout,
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
    <fieldset disabled={disabled} className="min-w-0 space-y-2">
      <legend className="mb-3 flex w-full items-center justify-between gap-2 font-semibold">
        {zh ? '选择订阅周期' : 'Choose a plan'}
        <span className="text-xs font-normal text-zinc-600 dark:text-zinc-300">
          {zh ? '每期总价 · 美元' : 'Total per cycle · USD'}
        </span>
      </legend>
      {webPlans.map((plan) => {
        const active = selection.key === plan.key;
        const { total, monthly, saving } = planSummary(plan);
        return (
          <label
            key={plan.key}
            className={
              'flex min-h-[68px] cursor-pointer items-center gap-3 rounded-2xl border px-3 py-2 transition-colors focus-within:ring-2 focus-within:ring-emerald-600 focus-within:ring-offset-2 motion-reduce:transition-none max-[359px]:min-h-[60px] max-[359px]:gap-2 max-[359px]:px-2 max-[359px]:py-1 ' +
              (active
                ? 'border-emerald-700 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-700 ring-inset dark:border-emerald-400 dark:bg-emerald-950 dark:text-white'
                : 'border-zinc-200 hover:border-emerald-600 dark:border-zinc-700')
            }
          >
            <input
              type="radio"
              name="period"
              value={plan.key}
              checked={active}
              className="sr-only"
              onChange={() => onSelect(plan)}
            />
            <span
              aria-hidden
              className={
                'grid size-5 shrink-0 place-items-center rounded-full border ' +
                (active
                  ? 'border-emerald-700 bg-emerald-700 text-white'
                  : 'border-zinc-400')
              }
            >
              {active && <Check size={14} strokeWidth={3} />}
            </span>
            <span className="flex flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold max-[359px]:text-sm">
              {zh
                ? plan.months + ' 个月'
                : plan.months === 1
                  ? '1 month'
                  : plan.months + ' months'}
              {saving > 0 && (
                <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-xs font-semibold text-emerald-900">
                  {zh ? '省 ' + saving + '%' : 'Save ' + saving + '%'}
                </span>
              )}
            </span>
            <span className="text-right tabular-nums">
              <strong className="text-lg">{total}</strong>
              <span className="block text-xs text-zinc-600 dark:text-zinc-300">
                {plan.months === 1
                  ? zh
                    ? '按月支付'
                    : 'Monthly'
                  : monthly + (zh ? '/月' : '/mo')}
              </span>
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

function subscribeLocation(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
}

export function WebSubscription({
  zh,
  children,
}: {
  zh: boolean;
  children: React.ReactNode;
}) {
  const [state, setState] = useState<BillingState>();
  const search = useSyncExternalStore(
    subscribeLocation,
    () => location.search,
    () => null
  );
  const context = pricingContext(search ?? '');
  const [choice, setSelection] = useState<WebPlan>();
  const selection = choice ?? context.plan;
  const [busy, setBusy] = useState(false);
  const [needsMode, setNeedsMode] = useState(false);
  const [checking, setChecking] = useState(true);
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  const locale = zh ? 'zh' : 'en';
  const prefix = zh ? '/zh' : '';
  const failure = zh
    ? '暂时无法确认会员状态。若已付款，请勿重复购买。'
    : 'We couldn’t verify your membership. If you paid, don’t pay again.';
  const pending = zh
    ? '还在确认付款，请勿重复购买。稍后可在这里重新查看。'
    : 'We’re still confirming your payment. Please check again shortly without paying again.';
  const login = () => {
    const next =
      '/pricing?plan=' +
      selection.key +
      (context.returning ? '&billing=return' : '');
    location.assign(prefix + '/login?redirect=' + encodeURIComponent(next));
  };

  useEffect(() => {
    if (search === null) return;
    if (readMode(document.cookie) !== 'adult') {
      setNeedsMode(true);
      setChecking(false);
      return;
    }
    setNeedsMode(false);
    const controller = new AbortController();
    const { signal } = controller;
    const current = pricingContext(search);
    let timer: number | undefined;
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        timer = window.setTimeout(resolve, ms);
        signal.addEventListener(
          'abort',
          () => {
            window.clearTimeout(timer);
            resolve();
          },
          { once: true }
        );
      });
    const read = async (
      action: 'refresh' | 'status'
    ): Promise<BillingState> => {
      const value = await callBilling(action, locale, undefined, signal);
      if (value.error === 'login' && action === 'refresh')
        return read('status');
      if (value.error || typeof value.enabled !== 'boolean')
        throw Error('Unavailable');
      return value;
    };
    async function load() {
      try {
        const value = current.returning
          ? await confirmReturn(read, wait, signal)
          : await read(current.portal || attempt > 0 ? 'refresh' : 'status');
        if (signal.aborted || !value) return;
        setState(value);
        setNotice('');
        if (
          current.returning &&
          !value.guest &&
          value.status !== 'active' &&
          !value.sandboxPaid
        )
          setNotice(pending);
      } catch {
        if (!signal.aborted) {
          setState(undefined);
          setNotice(failure);
        }
      } finally {
        if (!signal.aborted) setChecking(false);
      }
    }
    void load();
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) {
        lock.current = false;
        setBusy(false);
        setChecking(true);
        setAttempt((n) => n + 1);
      }
    };
    window.addEventListener('pageshow', restore);
    return () => {
      controller.abort();
      window.removeEventListener('pageshow', restore);
    };
  }, [search, attempt, locale, failure, pending]);

  async function open(action: 'checkout' | 'portal') {
    if (lock.current || checking || !state || !requireAdultPractice()) return;
    if (state.guest) {
      login();
      return;
    }
    lock.current = true;
    setBusy(true);
    setNotice('');
    let navigating = false;
    try {
      const result = await callBilling(action, locale, selection.key);
      if (result.error === 'login') {
        login();
        return;
      }
      if (result.error === 'existing') {
        setNotice(
          zh
            ? '已有订阅，请核对会员状态，避免重复付款。'
            : 'You already have a subscription. Check your membership before paying again.'
        );
      } else if (result.error === 'busy') {
        setNotice(
          zh
            ? '结账页正在打开，请稍后再查看。'
            : 'Checkout is already starting. Please check again shortly.'
        );
      } else if (result.url) {
        const link = new URL(result.url);
        if (
          link.origin !==
          (action === 'checkout'
            ? 'https://checkout.stripe.com'
            : 'https://billing.stripe.com')
        )
          throw Error();
        location.assign(link.href);
        navigating = true;
      } else throw Error();
    } catch {
      setNotice(failure);
    } finally {
      if (!navigating) {
        lock.current = false;
        setBusy(false);
      }
    }
  }
  const cta =
    'flex w-full items-center justify-center gap-2 min-h-[52px] rounded-2xl px-2 text-base max-[359px]:text-sm font-semibold bg-emerald-800 text-white hover:bg-emerald-900 active:bg-emerald-950 disabled:opacity-70';
  const secondary =
    'flex w-full min-h-12 items-center justify-center gap-2 rounded-2xl border border-emerald-700/40 px-3 text-center text-sm font-semibold text-emerald-900 disabled:opacity-60 dark:text-emerald-200';
  const active = state?.status === 'active';
  const retry = !!notice || state?.status === 'unknown';
  const showOffers = state
    ? canSubscribe(state, context.returning) && !retry
    : checking && !context.returning && !context.portal;
  const { total } = planSummary(selection);
  const spinner = (
    <LoaderCircle aria-hidden className="size-5 motion-safe:animate-spin" />
  );
  const progress = context.returning
    ? zh
      ? '正在确认付款，请勿重复购买…'
      : 'Confirming payment. Please don’t pay again.'
    : zh
      ? '正在查看会员状态…'
      : 'Checking membership…';
  if (needsMode)
    return (
      <div className="space-y-3">
        <p>
          {zh
            ? '订阅和账单管理仅供成人使用。'
            : 'Subscriptions and billing are available to adults only.'}
        </p>
        <button
          type="button"
          className={cta}
          onClick={() => requireAdultPractice()}
        >
          {zh ? '确认年龄后继续' : 'Check age to continue'}
        </button>
        <a className="block underline" href="mailto:support@aitalk.im">
          {zh ? '取消订阅或联系支持' : 'Cancellation and support'}
        </a>
      </div>
    );
  if (
    !checking &&
    !retry &&
    state &&
    !state.enabled &&
    !state.customer &&
    !context.returning &&
    !active
  )
    return children;
  return (
    <div
      className="space-y-3 max-[359px]:space-y-2"
      aria-busy={checking || busy}
      data-web-account={active && state?.web ? '' : undefined}
      data-pro-access={active || context.returning ? '' : undefined}
    >
      {state?.sandbox && (
        <p role="status" className="text-sm">
          {zh
            ? '测试模式，不会开通正式会员。'
            : 'Test mode. No live membership will be granted.'}
        </p>
      )}
      {state?.sandboxPaid && (
        <p role="status">
          {zh ? '测试付款已确认。' : 'Test payment confirmed.'}
        </p>
      )}
      {checking && !showOffers && (
        <p className="flex items-center gap-2 py-4 font-semibold" role="status">
          {spinner}
          {progress}
        </p>
      )}
      {!checking && active && (
        <>
          <div
            role="status"
            className="rounded-2xl bg-emerald-50 p-4 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50"
          >
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <CircleCheck className="size-6 shrink-0" aria-hidden />
              {zh ? 'Pro 会员已生效' : 'Your Pro membership is active'}
            </h2>
            <p className="mt-2 text-sm leading-6">
              {state.web && state.endsAt
                ? (state.cancelPending
                    ? zh
                      ? '已取消续费，可使用至 '
                      : 'Renewal canceled. Access ends '
                    : zh
                      ? '本期有效至 '
                      : 'Current period ends ') +
                  new Date(state.endsAt).toLocaleDateString(
                    zh ? 'zh-CN' : 'en-US',
                    { dateStyle: 'medium' }
                  )
                : zh
                  ? '当前账号已享有会员权益，无需重复订阅。'
                  : 'You already have access. No need to subscribe again.'}
            </p>
          </div>
          <a className={cta} href={prefix + '/lessons'}>
            {zh ? '继续练习' : 'Continue practising'}
            <ArrowRight className="size-5" aria-hidden />
          </a>
        </>
      )}
      {!checking && context.returning && state?.guest && (
        <>
          <p role="status">
            {zh
              ? '请登录购买时的账号以确认会员状态。'
              : 'Sign in with the account you used at checkout to confirm access.'}
          </p>
          <button type="button" onClick={login} className={cta}>
            {zh ? '登录查看会员' : 'Sign in to check membership'}
          </button>
        </>
      )}
      {!checking && retry && (
        <div className="space-y-3 text-sm leading-6">
          <p role="status">{notice || failure}</p>
          <button
            type="button"
            className={secondary}
            disabled={busy}
            onClick={() => {
              setChecking(true);
              setAttempt((n) => n + 1);
            }}
          >
            <RefreshCw className="size-4" aria-hidden />
            {zh ? '重新查看会员状态' : 'Check membership again'}
          </button>
          <a
            className="inline-flex min-h-11 items-center font-medium underline"
            href="mailto:support@aitalk.im"
          >
            {zh ? '联系支持' : 'Contact support'}
          </a>
        </div>
      )}
      {showOffers && (
        <>
          {context.canceled && (
            <p className="text-sm" role="status">
              {zh
                ? '已退出结账，仍可调整方案。'
                : 'Checkout closed. You can change plans.'}
            </p>
          )}
          <SubscriptionOptions
            zh={zh}
            selection={selection}
            onSelect={setSelection}
            disabled={busy || checking}
          />
          <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-300">
            {zh
              ? '优惠按连续月付计算。按所选周期自动续费，可在下次扣款前取消。'
              : 'Savings vs. monthly billing. Auto-renews unless canceled before the next charge.'}
          </p>
          <button
            type="button"
            className={cta}
            disabled={busy || checking}
            onClick={() => open('checkout')}
          >
            {busy || checking ? (
              spinner
            ) : (
              <LockKeyhole aria-hidden className="size-4" />
            )}
            <span aria-live="polite">
              {checking
                ? progress
                : busy
                  ? zh
                    ? '正在打开…'
                    : 'Opening…'
                  : (state?.guest
                      ? zh
                        ? '登录后订阅'
                        : 'Sign in to subscribe'
                      : zh
                        ? '继续结账'
                        : 'Checkout') +
                    ' · ' +
                    total}
            </span>
          </button>
          <div className="text-center text-[13px] leading-5">
            <a
              className="inline-flex min-h-11 items-center justify-center gap-1.5 font-medium text-emerald-800 underline-offset-4 hover:underline dark:text-emerald-200"
              href={
                prefix + '/terms-of-service#' + (zh ? '7-退款' : '7-refunds')
              }
            >
              <ShieldCheck aria-hidden className="size-4 shrink-0" />
              {zh
                ? '首次网页订阅享 7 天退款保障'
                : '7-day refund on your first web subscription'}
            </a>
            <p className="text-zinc-600 dark:text-zinc-300">
              {zh
                ? '已有 Apple 订阅？请先在 iPhone 上恢复购买。'
                : 'Already subscribed through Apple? Restore purchases on your iPhone first.'}
            </p>
          </div>
        </>
      )}
      {!checking && state?.customer && (
        <button
          type="button"
          disabled={busy}
          className={secondary}
          onClick={() => open('portal')}
        >
          {busy && spinner}
          {zh ? '管理网页订阅与账单' : 'Manage web subscription and invoices'}
        </button>
      )}
    </div>
  );
}

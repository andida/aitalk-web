'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  ChevronDown,
  RefreshCw,
  X,
} from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/shared/components/ui/dialog';

import { IOS_APP_STORE_URL, IOS_SUBSCRIPTIONS_URL } from '../constants';
import { membershipLabel, type Membership } from '../lib/membership';
import { refreshMembership } from '../membership-action';

type State = {
  zh: boolean;
  email?: string;
  latest: Membership | null;
  pending: boolean;
  failed: boolean;
  refresh: () => void;
};
const Context = createContext<State | null>(null);

function useMembership() {
  const state = useContext(Context);
  if (!state) throw new Error('Missing membership provider');
  return state;
}

// One in-flight refresh per signed-in layout. No billing calls are needed
// to open the home page, change lessons or start a normal conversation.
export function MembershipProvider({
  children,
  owner,
  locale,
  email,
}: {
  children: ReactNode;
  owner: string;
  locale: string;
  email?: string;
}) {
  const [latest, setLatest] = useState<Membership | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const running = useRef(false);
  const refresh = useCallback(() => {
    if (running.current) return;
    running.current = true;
    setPending(true);
    setFailed(false);
    refreshMembership(owner)
      .then((next) => {
        setLatest(next);
      })
      .catch(() => {
        setLatest(null);
        setFailed(true);
      })
      .finally(() => {
        running.current = false;
        setPending(false);
      });
  }, [owner]);
  return (
    <Context.Provider
      value={{ latest, zh: locale === 'zh', email, pending, failed, refresh }}
    >
      {children}
    </Context.Provider>
  );
}

export function MembershipButton({ onResolved }: { onResolved?: () => void }) {
  const { zh, refresh, latest, pending, failed } = useMembership();
  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) refresh();
        else if (
          !pending &&
          !failed &&
          latest &&
          !latest.inconsistent &&
          (latest.vip_status === 'active' || (latest.balance ?? 0) > 0)
        )
          onResolved?.();
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
        >
          {zh ? '查看会员与额度' : 'Check membership'}
        </button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="top-auto bottom-0 max-h-[90dvh] max-w-full translate-y-0 gap-1 overflow-y-auto overscroll-contain rounded-t-3xl rounded-b-none bg-white px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-zinc-950 sm:top-1/2 sm:bottom-auto sm:max-w-md sm:-translate-y-1/2 sm:rounded-3xl sm:p-6 dark:bg-zinc-950 dark:text-white"
      >
        <div className="flex items-center justify-between">
          <DialogTitle className="text-xl font-bold">
            {zh ? '会员与额度' : 'Membership'}
          </DialogTitle>
          <DialogClose
            aria-label={zh ? '关闭会员面板' : 'Close membership'}
            className="grid size-11 place-items-center rounded-full hover:bg-zinc-100 dark:hover:bg-white/10"
          >
            <X className="size-5" />
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">
          {zh
            ? '查看当前账号的会员状态和恢复购买方法。'
            : 'Check your account and find out how to restore a subscription.'}
        </DialogDescription>
        <MembershipDetails initial={null} />
        <DialogClose className="mt-2 min-h-12 rounded-2xl bg-emerald-700 px-4 text-sm font-bold text-white hover:bg-emerald-800 active:bg-emerald-900">
          {zh ? '返回继续学习' : 'Back to learning'}
        </DialogClose>
      </DialogContent>
    </Dialog>
  );
}

export function MembershipCard({ initial }: { initial: Membership | null }) {
  const { zh } = useMembership();
  useEffect(() => {
    if (window.location.hash === '#membership')
      document.getElementById('membership')?.scrollIntoView({ block: 'start' });
  }, []);
  return (
    <div className="rounded-3xl border border-emerald-900/10 bg-white p-4 shadow-sm sm:p-6 dark:border-white/10 dark:bg-white/5">
      <h2 className="mb-3 text-xl font-bold">
        {zh ? '会员与额度' : 'Membership'}
      </h2>
      <MembershipDetails initial={initial} />
    </div>
  );
}

function MembershipDetails({ initial }: { initial: Membership | null }) {
  const { zh, email, latest, pending, failed, refresh } = useMembership();
  const value = failed
    ? null
    : initial && (!latest || initial.checkedAt > latest.checkedAt)
      ? initial
      : latest;
  const active = value?.vip_status === 'active' && !value.inconsistent;
  const unavailable = !value?.available;
  const order = value?.apple;
  const web = value?.web;
  const label = pending
    ? zh
      ? '正在核对…'
      : 'Checking…'
    : unavailable
      ? zh
        ? '暂时无法确认'
        : 'Unable to confirm'
      : value.inconsistent
        ? zh
          ? '订阅记录不一致'
          : 'Records differ'
        : !value.vip_status
          ? zh
            ? '未确认订阅'
            : 'Subscription unconfirmed'
          : membershipLabel(value, zh ? 'zh' : 'en');
  const away = useRef(false);
  // Refresh after leaving for Apple. Don't poll or resubmit a paid request.
  useEffect(() => {
    const onReturn = () => {
      if (away.current && !document.hidden) {
        away.current = false;
        refresh();
      }
    };
    const onVisibility = () => {
      if (document.hidden) away.current = true;
      else onReturn();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onReturn);
    window.addEventListener('pageshow', onReturn);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onReturn);
      window.removeEventListener('pageshow', onReturn);
    };
  }, [refresh]);
  const formatDate = (ms: number) =>
    new Intl.DateTimeFormat(zh ? 'zh-CN' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(ms);
  const linkClass =
    'inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-emerald-800 dark:text-emerald-200';
  return (
    <div className="min-w-0 text-sm leading-relaxed">
      <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-950 dark:bg-emerald-400/10 dark:text-emerald-50">
        <div className="flex items-center justify-between gap-2">
          <div role="status" aria-busy={pending} className="min-w-0">
            <div className="flex items-center gap-1.5 font-bold">
              {active && !pending && (
                <BadgeCheck aria-hidden className="size-5 shrink-0" />
              )}
              {label}
            </div>
            {email && (
              <p className="mt-0.5 text-xs wrap-anywhere opacity-80">{email}</p>
            )}
          </div>
          <button
            type="button"
            disabled={pending}
            onClick={refresh}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-emerald-800/10 bg-white px-3 font-semibold text-emerald-800 disabled:opacity-60 dark:bg-white/10 dark:text-emerald-100"
          >
            <RefreshCw
              className={pending ? 'size-4 motion-safe:animate-spin' : 'size-4'}
            />
            {zh ? '刷新' : 'Refresh'}
          </button>
        </div>
        {!pending && value?.balance != null && !active && (
          <div className="mt-3 flex items-center justify-between border-t border-emerald-900/10 pt-2 dark:border-white/10">
            <span>{zh ? 'AI 工具剩余额度' : 'AI tool credits'}</span>
            <strong className="text-base tabular-nums">{value.balance}</strong>
          </div>
        )}
        {!pending && web && (
          <div className="mt-2 text-xs">
            {zh ? '网页订阅' : 'Web subscription'} · {web.months}
            {zh ? ' 个月' : web.months === 1 ? ' month' : ' months'}
            <br />
            {web.cancelPending
              ? zh
                ? '续订已取消，有效至'
                : 'Renewal canceled. Access until'
              : zh
                ? '当前订阅有效至'
                : 'Current period ends'}{' '}
            {formatDate(web.endsAt)} UTC
          </div>
        )}
        {!pending && order && (
          <div className="mt-2 text-xs">
            {zh ? 'App Store 记录' : 'App Store record'} ·{' '}
            {zh
              ? order.months + ' 个月'
              : order.months === 1
                ? '1 month'
                : order.months + ' months'}
            <br />
            {zh ? '记录到期日' : 'Recorded expiry'} · {formatDate(order.endsAt)}{' '}
            UTC
          </div>
        )}
      </div>
      {!pending && (unavailable || value.inconsistent) && (
        <p
          role="alert"
          className="mt-3 rounded-xl bg-amber-50 p-3 text-amber-950 dark:bg-amber-300/10 dark:text-amber-100"
        >
          {unavailable
            ? zh
              ? '无法读取会员状态，请稍后再试。'
              : 'Could not load membership. Try refreshing later.'
            : zh
              ? '账号状态和 App Store 订单记录不一致。请先恢复购买，避免重复订阅。'
              : 'The account and App Store records differ. Restore your purchase before subscribing again.'}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-center gap-x-5">
        {value?.webCustomer && (
          <Link href="/pricing" className={linkClass}>
            {zh ? '管理网页订阅与账单' : 'Manage web subscription and invoices'}
            <ArrowUpRight className="size-4" />
          </Link>
        )}
        {order && (
          <a
            className={linkClass}
            href={IOS_SUBSCRIPTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              away.current = true;
            }}
          >
            {zh ? '管理 Apple 订阅' : 'Manage Apple subscriptions'}
            <ArrowUpRight className="size-4" />
          </a>
        )}
        {!pending && !active && value?.available && !value?.inconsistent && (
          <Link
            href="/pricing"
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
            onClick={() => {
              away.current = true;
            }}
          >
            {zh ? '比较 Pro 方案' : 'Compare Pro plans'}
            <ArrowUpRight className="size-4" />
          </Link>
        )}
        {!pending && !active && (
          <a
            className={linkClass}
            href={IOS_APP_STORE_URL}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              away.current = true;
            }}
          >
            {zh ? '在 App Store 查看 AITalk' : 'View AITalk on the App Store'}
            <ArrowUpRight className="size-4" />
          </a>
        )}
      </div>
      <details className="group border-t border-zinc-200 dark:border-white/10">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-1 font-semibold [&::-webkit-details-marker]:hidden">
          {zh ? '已订阅，如何恢复购买？' : 'Already subscribed on iPhone?'}
          <ChevronDown className="size-4 shrink-0 group-open:rotate-180" />
        </summary>
        <ol className="list-decimal space-y-1 pl-5 text-zinc-600 dark:text-zinc-300">
          <li>
            {zh
              ? '在 iPhone 上使用购买时的 Apple 账号，并登录上方对应的 AITalk 账号。'
              : 'On iPhone, use the Apple Account that made the purchase and sign in to the same AITalk account.'}
          </li>
          <li>
            {zh
              ? '在 AITalk App 会员页选择“恢复购买”。'
              : 'Select Restore Purchases in the AITalk app.'}
          </li>
          <li>
            {zh
              ? '回到此处刷新，核对最新的服务器记录。'
              : 'Return here and refresh to check your server record.'}
          </li>
        </ol>
      </details>
    </div>
  );
}

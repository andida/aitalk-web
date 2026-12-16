'use client';

import { useEffect, useState, useTransition } from 'react';
import { ArrowUpRight, RefreshCw } from 'lucide-react';

import { membershipLabel, type membershipSnapshot } from '../lib/membership';
import { refreshMembership } from '../membership-action';

export function MembershipCard({
  initial,
  locale,
}: {
  initial: ReturnType<typeof membershipSnapshot>;
  locale: string;
}) {
  const zh = locale === 'zh';
  const [snapshot, setSnapshot] = useState(initial);
  const [notice, setNotice] = useState('');
  const [pending, start] = useTransition();
  useEffect(() => {
    if (window.location.hash === '#membership')
      document.getElementById('membership')?.scrollIntoView({ block: 'start' });
  }, []);
  function refresh() {
    setNotice('');
    start(async () => {
      try {
        const next = await refreshMembership();
        setSnapshot(next);
        if (next.vip_status || next.balance !== null)
          setNotice(zh ? '已刷新' : 'Updated');
      } catch {
        setSnapshot({ vip_status: null, balance: null });
        setNotice(zh ? '刷新失败，请重试。' : 'Refresh failed. Try again.');
      }
    });
  }
  return (
    <div className="rounded-3xl border border-emerald-900/10 bg-white p-4 shadow-sm sm:p-6 dark:border-white/10 dark:bg-white/5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-xl font-bold">
          {zh ? '会员与额度' : 'Membership'}
        </h2>
        <button
          type="button"
          onClick={refresh}
          disabled={pending}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60 dark:text-emerald-200 dark:hover:bg-white/10"
        >
          <RefreshCw
            className={pending ? 'size-4 motion-safe:animate-spin' : 'size-4'}
          />
          {zh ? '刷新' : 'Refresh'}
        </button>
      </div>
      <div
        role="status"
        aria-busy={pending}
        className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
      >
        <strong
          className={
            snapshot.vip_status === 'active'
              ? 'text-emerald-700 dark:text-emerald-300'
              : ''
          }
        >
          {membershipLabel(snapshot, locale)}
        </strong>
        {snapshot.balance !== null && snapshot.vip_status !== 'active' && (
          <span>
            {zh ? 'AI 工具剩余额度' : 'AI tool credits'} · {snapshot.balance}
          </span>
        )}
        <span className="text-xs">{notice}</span>
      </div>
      <p className="mt-3 max-w-prose text-sm leading-relaxed text-zinc-600 dark:text-zinc-300">
        {zh
          ? '已在 iPhone 订阅但状态不符？请用同一 AITalk 账号在 App 会员页恢复购买，再回到这里刷新服务器记录。'
          : 'Missing an iPhone subscription? Restore purchases in the app with the same AITalk account, then refresh here.'}
      </p>
      <a
        className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-emerald-800 dark:text-emerald-200"
        href="https://apps.apple.com/us/app/aitalk-ai-language-tutor/id6463466290"
        target="_blank"
        rel="noopener noreferrer"
      >
        {zh ? '在 App Store 查看 AITalk' : 'View AITalk on the App Store'}
        <ArrowUpRight className="size-4" />
      </a>
    </div>
  );
}

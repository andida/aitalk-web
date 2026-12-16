'use client';

import { useLocale } from 'next-intl';

export default function PracticeLoading() {
  const zh = useLocale() === 'zh';
  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 mx-auto flex h-dvh max-w-7xl flex-col gap-4 overflow-hidden bg-[#f4f9f6] pt-[max(0.5rem,env(safe-area-inset-top))] md:static md:p-5 dark:bg-zinc-950"
    >
      <span className="sr-only">
        {zh ? '正在加载练习' : 'Loading practice'}
      </span>
      <div
        aria-hidden
        className="flex h-24 shrink-0 items-center justify-between bg-white px-5 motion-safe:animate-pulse md:rounded-3xl dark:bg-zinc-900"
      >
        <div className="space-y-3">
          <div className="h-3 w-20 rounded-md bg-emerald-100 dark:bg-emerald-950" />
          <div className="h-5 w-36 rounded-lg bg-zinc-100 dark:bg-white/10" />
        </div>
        <div className="size-10 rounded-full bg-emerald-50 dark:bg-white/10" />
      </div>
      <div
        aria-hidden
        className="mx-3 flex items-start gap-3 motion-safe:animate-pulse"
      >
        <div className="size-8 rounded-full bg-emerald-100 dark:bg-emerald-950" />
        <div className="w-3/4 max-w-sm space-y-4 rounded-3xl rounded-tl-md bg-white p-5 dark:bg-zinc-900">
          <div className="h-3 w-16 rounded-md bg-emerald-100 dark:bg-emerald-950" />
          <div className="h-4 rounded-md bg-zinc-100 dark:bg-white/10" />
          <div className="h-4 w-2/3 rounded-md bg-zinc-100 dark:bg-white/10" />
        </div>
      </div>
      <div
        aria-hidden
        className="mt-auto grid h-24 shrink-0 place-items-center rounded-t-3xl bg-white md:rounded-3xl dark:bg-zinc-900"
      >
        <div className="size-16 rounded-full bg-emerald-100 motion-safe:animate-pulse md:h-12 md:w-[95%] md:rounded-2xl dark:bg-emerald-950" />
      </div>
    </div>
  );
}

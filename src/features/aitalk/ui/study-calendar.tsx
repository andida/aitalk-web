'use client';

import { useState, useSyncExternalStore } from 'react';
import { ChevronLeft, ChevronRight, Flame, Trophy } from 'lucide-react';
import { useLocale } from 'next-intl';

import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import {
  dayKey,
  deviceDays,
  studySummary,
  type StudyDay,
} from '../lib/study-calendar';

const subscribe = () => () => {};

type CalendarProps = { days: StudyDay[] | null; userId: string };
function useReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}

export function StudyDayCount({
  days,
  userId,
  streak = false,
}: CalendarProps & { streak?: boolean }) {
  const ready = useReady();
  const [today] = useState(() => new Date());
  if (!ready) return '—';
  const { counts, current } = studySummary(
    [...(days ?? []), ...deviceDays(userId)],
    today
  );
  return days || counts.size ? String(streak ? current : counts.size) : '—';
}

export function StudyCalendar({ days, userId }: CalendarProps) {
  const ready = useReady();
  const locale = useLocale();
  const zh = locale === 'zh';
  const [today] = useState(() => new Date());
  const [selected, setSelected] = useState(today);
  if (!ready)
    return (
      <div className="h-96 animate-pulse rounded-3xl bg-zinc-100 dark:bg-white/5" />
    );
  const { current, best, counts } = studySummary(
    [...(days ?? []), ...deviceDays(userId)],
    today
  );
  const week = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - 6 + i);
    return { date, count: counts.get(dayKey(date)) || 0 };
  });
  const peak = Math.max(1, ...week.map((day) => day.count));
  const year = selected.getFullYear(),
    month = selected.getMonth();
  const start = new Date(year, month, 1);
  const length = new Date(year, month + 1, 0).getDate();
  const currentMonth =
    year === today.getFullYear() && month === today.getMonth();
  const activity = counts.get(dayKey(selected)) || 0;
  const format = (date: Date, opts: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString(locale, opts);
  const duration = (count: number) =>
    zh ? count + ' 天' : count + (count === 1 ? ' day' : ' days');
  return (
    <section className="rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-white/5">
      <h2 className="text-xl font-black">
        {zh ? '学习日历' : 'Study calendar'}
      </h2>
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
        <span className="inline-flex items-center gap-1">
          <Flame className="size-4 text-orange-600" />
          {zh ? '当前连续' : 'Current'} · {duration(current)}
        </span>
        <span className="inline-flex items-center gap-1">
          <Trophy className="size-4 text-amber-600" />
          {zh ? '最长连续' : 'Best'} · {duration(best)}
        </span>
      </div>
      <h3 className="mt-4 text-sm font-bold">
        {zh ? '近 7 天练习次数' : 'Practice activity · last 7 days'}
      </h3>
      <div className="my-3 grid grid-cols-7 gap-2 text-center text-xs">
        {week.map(({ date, count }) => (
          <div key={dayKey(date)}>
            <div className="font-semibold">{count}</div>
            <div className="mx-auto my-1 flex h-12 w-4 items-end rounded-full bg-zinc-100 dark:bg-white/10">
              <div
                className="w-full rounded-full bg-emerald-600"
                style={{ height: (count / peak) * 100 + '%' }}
              />
            </div>
            {format(date, { weekday: 'short' })}
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center">
        <h3 className="mr-auto font-bold" aria-live="polite">
          {format(start, { year: 'numeric', month: 'long' })}
        </h3>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={zh ? '上个月' : 'Previous month'}
          onClick={() => setSelected(new Date(year, month - 1, 1))}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="size-11"
          aria-label={zh ? '下个月' : 'Next month'}
          disabled={currentMonth}
          onClick={() => setSelected(new Date(year, month + 1, 1))}
        >
          <ChevronRight />
        </Button>
      </div>
      <div className="grid grid-cols-7 gap-0.5 text-center text-sm tabular-nums">
        {Array.from({ length: 7 }, (_, i) => (
          <span
            key={i}
            className="py-2 text-xs font-bold text-zinc-500 dark:text-zinc-400"
          >
            {format(new Date(2024, 8, 1 + i), { weekday: 'narrow' })}
          </span>
        ))}
        {Array.from({ length }, (_, i) => {
          const day = new Date(year, month, i + 1);
          const count = counts.get(dayKey(day)) || 0;
          const active = selected.getDate() === i + 1;
          return (
            <button
              key={i}
              type="button"
              style={
                i === 0 ? { gridColumnStart: start.getDay() + 1 } : undefined
              }
              aria-label={
                format(day, { dateStyle: 'long' }) +
                (count ? ' · ' + count : '')
              }
              aria-pressed={active}
              disabled={day > today}
              onClick={() => setSelected(day)}
              className={cn(
                'flex min-h-11 flex-col items-center justify-center gap-0.5 rounded-xl disabled:opacity-30',
                active
                  ? 'bg-emerald-700 font-bold text-white'
                  : count
                    ? 'bg-emerald-50 font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
                    : 'enabled:hover:bg-zinc-100 dark:enabled:hover:bg-white/10'
              )}
            >
              {i + 1}
              <span
                className={cn(
                  'size-1 rounded-full',
                  count ? 'bg-current' : 'bg-transparent'
                )}
              />
            </button>
          );
        })}
      </div>
      <div
        aria-live="polite"
        className="mt-3 flex flex-wrap justify-between gap-1 border-t pt-3 text-sm"
      >
        <strong>
          {format(selected, {
            month: 'short',
            day: 'numeric',
            weekday: 'short',
          })}
        </strong>
        <span>
          {activity
            ? (zh ? '练习次数' : 'Activity') + ' · ' + activity
            : days
              ? zh
                ? '暂无练习'
                : 'No activity'
              : ''}
        </span>
      </div>
      {!days && (
        <button
          className="mt-2 text-sm underline"
          onClick={() => location.reload()}
        >
          {zh
            ? '云端记录加载失败，点此重试'
            : 'Could not load synced activity. Retry'}
        </button>
      )}
    </section>
  );
}

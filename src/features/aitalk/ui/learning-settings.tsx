'use client';

import { useState, useTransition } from 'react';
import { Pencil } from 'lucide-react';
import { useLocale } from 'next-intl';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/shared/components/ui/dialog';

import { DAILY_MINUTE_OPTIONS, ONBOARDING_FOCUS } from '../constants';
import { focusLabel, type Settings } from '../lib/learning-settings';
import { saveLearningSettings } from '../settings-actions';

type Props = { initial: Settings; languages: string[] };

export function LearningSettings(props: Props) {
  const zh = useLocale() === 'zh';
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" className="min-h-11 rounded-xl">
          <Pencil className="size-4" />
          {zh ? '编辑资料' : 'Edit profile'}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl">
        <DialogHeader>
          <DialogTitle>{zh ? '学习设置' : 'Learning settings'}</DialogTitle>
          <DialogDescription>
            {zh
              ? '切换语言会保留原课程进度。保存后将返回课程页。'
              : 'Each language keeps its own progress. Saving takes you to your lessons.'}
          </DialogDescription>
        </DialogHeader>
        <SettingsForm {...props} />
      </DialogContent>
    </Dialog>
  );
}

function SettingsForm({ initial, languages }: Props) {
  const zh = useLocale() === 'zh';
  const [draft, set] = useState(initial);
  const [error, setError] = useState('');
  const [busy, start] = useTransition();
  const field =
    'mt-1 min-h-11 w-full rounded-xl border bg-background px-3 text-base font-normal';
  const options = (key: 'native' | 'learn') => [
    ...new Set([initial[key], ...languages]),
  ];
  const names = ONBOARDING_FOCUS.map((x) => ({
    value: x.value,
    label: focusLabel(x.value, zh),
  }));
  const minutes = DAILY_MINUTE_OPTIONS.map((o) => o.value);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setError('');
        start(async () => {
          try {
            setError(await saveLearningSettings(initial.learn, draft));
          } catch {
            setError('failed');
          }
        });
      }}
    >
      <fieldset disabled={busy} className="grid gap-4 text-sm font-bold">
        <label>
          {zh ? '昵称' : 'Nickname'}
          <input
            required
            className={field}
            maxLength={48}
            value={draft.name}
            onChange={(e) => set({ ...draft, name: e.target.value })}
          />
        </label>
        <div className="grid grid-cols-2 gap-3">
          {(['native', 'learn'] as const).map((k) => (
            <label key={k} className="min-w-0">
              {k === 'native'
                ? zh
                  ? '母语'
                  : 'Native language'
                : zh
                  ? '学习语言'
                  : 'Learning language'}
              <select
                className={field}
                value={draft[k]}
                onChange={(e) => {
                  set({ ...draft, [k]: e.target.value });
                  setError('');
                }}
              >
                {options(k).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        {initial.learn !== draft.learn && (
          <p className="text-sm font-normal text-zinc-500">
            {zh
              ? '已有课程将恢复上次的级别和偏好，新课程从级别 1 开始。'
              : 'Returning courses resume your previous level and preferences. New courses start at Level 1.'}
          </p>
        )}
        <label>
          {zh ? '学习重点' : 'Focus'}
          <select
            className={field}
            value={draft.focus}
            onChange={(e) => set({ ...draft, focus: e.target.value })}
          >
            {!names.some((x) => x.value === initial.focus) && (
              <option>{initial.focus}</option>
            )}
            {names.map((x) => (
              <option key={x.value} value={x.value}>
                {x.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          {zh ? '每日目标' : 'Daily goal'}
          <select
            className={field}
            value={draft.minutes}
            onChange={(e) => set({ ...draft, minutes: Number(e.target.value) })}
          >
            {[...new Set([...minutes, initial.minutes])].map((n) => (
              <option value={n} key={n}>
                {n} {zh ? '分钟' : 'minutes'}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error === 'unavailable'
            ? zh
              ? '当前语言暂无对应课程。'
              : 'This course is unavailable.'
            : zh
              ? '保存失败，请刷新后重试。'
              : 'Could not save. Refresh and try again.'}
        </p>
      )}
      <DialogFooter className="mt-5">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={busy}>
            {zh ? '取消' : 'Cancel'}
          </Button>
        </DialogClose>
        <Button
          type="submit"
          disabled={
            busy ||
            !draft.name.trim() ||
            JSON.stringify(initial) === JSON.stringify(draft)
          }
          className="bg-emerald-700 text-white hover:bg-emerald-800"
        >
          {busy
            ? zh
              ? '保存中…'
              : 'Saving…'
            : zh
              ? '保存设置'
              : 'Save changes'}
        </Button>
      </DialogFooter>
    </form>
  );
}

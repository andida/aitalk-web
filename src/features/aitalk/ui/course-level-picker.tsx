'use client';

import { useEffect, useState, useTransition } from 'react';
import { ChevronDown, Layers } from 'lucide-react';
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

import { changeCourseLevelAction } from '../actions';
import { normalizeLearningLevel } from '../lib/course-plan';
import { readLevelCounts } from '../settings-actions';

const names = [
  ['Speaking basics', '开口基础'],
  ['Everyday speaking', '日常表达'],
  ['Confident conversations', '自信对话'],
  ['Discussion & fluency', '流利讨论'],
  ['Advanced speaking', '进阶口语'],
];

type Props = { language: string; level: string | null | undefined };

export function CourseLevelPicker({ language, level }: Props) {
  const zh = useLocale() === 'zh';
  const current = normalizeLearningLevel(level);
  return (
    <Dialog key={language + current}>
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="min-h-10 rounded-full border-emerald-600/30 bg-white px-4 font-bold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-200"
        >
          <Layers aria-hidden="true" />
          {zh ? '级别' : 'Level'} {current}
          <ChevronDown aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-3xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{zh ? '选择课程级别' : 'Choose a level'}</DialogTitle>
          <DialogDescription>
            {zh
              ? '切换级别会保留每个级别的学习进度。'
              : 'Your progress is saved separately for each level.'}
          </DialogDescription>
        </DialogHeader>
        <LevelForm language={language} current={current} zh={zh} />
      </DialogContent>
    </Dialog>
  );
}

function LevelForm({
  language,
  current,
  zh,
}: {
  language: string;
  current: number;
  zh: boolean;
}) {
  const [counts, setCounts] = useState<Record<number, number> | null>(null);
  useEffect(() => {
    let active = true;
    readLevelCounts(language)
      .then((rows) => {
        if (active) setCounts(rows);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [language]);
  const [selected, setSelected] = useState(current);
  const [error, setError] = useState<'unavailable' | 'failed' | null>(null);
  const [pending, startTransition] = useTransition();

  function save() {
    startTransition(async () => {
      try {
        setError(await changeCourseLevelAction(language, String(selected)));
      } catch {
        setError('failed');
      }
    });
  }

  return (
    <div>
      <fieldset disabled={pending} className="grid gap-2">
        <legend className="sr-only">{zh ? '课程级别' : 'Course level'}</legend>
        {names.map(([en, cn], index) => {
          const value = index + 1;
          return (
            <label
              key={value}
              className="flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 hover:bg-zinc-50 has-checked:border-emerald-600 has-checked:bg-emerald-50 dark:hover:bg-white/5 dark:has-checked:bg-emerald-950"
            >
              <input
                className="size-4 accent-emerald-700"
                type="radio"
                name="level"
                value={value}
                checked={selected === value}
                onChange={() => {
                  setSelected(value);
                  setError(null);
                }}
              />
              <span className="flex-1">
                <span className="block text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {zh ? '级别' : 'Level'} {value}
                </span>
                <span className="font-semibold">{zh ? cn : en}</span>
                {counts && (
                  <span className="block text-xs font-normal text-zinc-500">
                    {counts[value] || 0} {zh ? '课已完成' : 'completed'}
                  </span>
                )}
              </span>
              {current === value && (
                <span className="text-xs font-medium text-zinc-500">
                  {zh ? '当前' : 'Current'}
                </span>
              )}
            </label>
          );
        })}
      </fieldset>
      {error && !pending && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {error === 'unavailable'
            ? zh
              ? '此语言暂未开放该级别的课程。'
              : 'This level is unavailable for your learning language.'
            : zh
              ? '未能保存，请刷新后重试。'
              : 'Could not save your level. Refresh and try again.'}
        </p>
      )}
      <DialogFooter className="mt-5">
        <DialogClose asChild>
          <Button type="button" variant="outline" disabled={pending}>
            {zh ? '取消' : 'Cancel'}
          </Button>
        </DialogClose>
        <Button
          type="button"
          onClick={save}
          disabled={selected === current || pending}
          className="bg-emerald-700 text-white hover:bg-emerald-800"
        >
          {pending
            ? zh
              ? '保存中…'
              : 'Saving…'
            : zh
              ? '保存级别'
              : 'Save level'}
        </Button>
      </DialogFooter>
    </div>
  );
}

'use client';

import { useRef, useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';

import { VoiceControls } from './guest-practice';
import { GuestReview } from './guest-review';
import type { SpeakingTask } from './practice-studio';

export function GuidedPractice({
  tasks,
  zh,
  tutor = false,
}: {
  tasks: SpeakingTask[];
  zh: boolean;
  tutor?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string[]>>({});
  const [attempted, setAttempted] = useState<number[]>([]);
  const [showResults, setShowResults] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const task = tasks[index];
  const checked = answers[index];

  const remaining = tasks.findIndex((_, i) => !answers[i]);
  const total = tasks.reduce((n, t) => n + t.checks.length, 0);
  const points = Object.values(answers).reduce((n, row) => n + row.length, 0);
  const scene = tutor ? 'tutor' : 'speaking_test';
  const event = attempted.includes(index)
    ? undefined
    : attempted.length === 0
      ? 'guest_start'
      : 'guest_progress';

  function move(i: number) {
    setRound((n) => n + 1);
    setIndex(i);
    requestAnimationFrame(() => {
      pane.current?.focus({ preventScroll: true });
      pane.current?.scrollIntoView({ block: 'start' });
    });
  }

  return (
    <div
      ref={pane}
      tabIndex={-1}
      data-lab={tutor ? 'tutor' : 'speaking'}
      className="scroll-mt-24 outline-none"
    >
      {showResults ? (
        <GuestReview
          zh={zh}
          scene={scene}
          retry={() => {
            setAnswers({});
            setAttempted([]);
            setShowResults(false);
            move(0);
          }}
        >
          <p className="font-medium">
            {zh ? '自评完成项' : 'Self-checks completed'} · {points} / {total}
          </p>
          <ul className="divide-y divide-zinc-200 dark:divide-zinc-700">
            {tasks.map((t, i) => {
              const focus = t.checks.find(
                (check) => !answers[i].includes(check)
              );
              return (
                <li key={t.label} className="py-3">
                  <p className="flex justify-between font-semibold">
                    {t.label}
                    <span>
                      {answers[i].length} / {t.checks.length}
                    </span>
                  </p>
                  <p className="mt-1 text-sm">
                    {focus
                      ? (zh ? '下次自查 · ' : 'Next check · ') + focus
                      : zh
                        ? '换一个细节，试着脱稿再说。'
                        : 'Change one detail and try again without notes.'}
                  </p>
                </li>
              );
            })}
          </ul>
          <p className="text-sm">
            {zh
              ? '以上是你的自评记录，未进行 AI 打分。'
              : 'This summary uses your own checks. The audio is not graded.'}
          </p>
        </GuestReview>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
            <span>
              {tutor ? (zh ? '口语小课' : 'Speaking lesson') : task.label}
            </span>
            <span>
              {index + 1} / {tasks.length}
            </span>
          </div>
          {tutor && (
            <div className="mt-3 flex rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-800">
              {tasks.map((t, i) => (
                <button
                  key={t.label}
                  type="button"
                  disabled={busy}
                  aria-pressed={i === index}
                  onClick={() => {
                    if (i !== index) move(i);
                  }}
                  className="flex min-h-11 flex-1 items-center justify-center gap-1 rounded-xl px-1 text-sm font-semibold aria-pressed:bg-emerald-900 aria-pressed:text-white"
                >
                  {answers[i] && <Check size={14} />}
                  {t.label}
                </button>
              ))}
            </div>
          )}
          <div key={round}>
            <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-300">
              {task.hint}
            </p>
            <p
              lang="en"
              aria-live="polite"
              className="my-3 text-xl leading-snug font-semibold tracking-tight sm:text-2xl"
            >
              {task.question}
            </p>
            <VoiceControls
              zh={zh}
              timed
              limit={task.seconds}
              question={task.question}
              answer={task.sample}
              onBusy={setBusy}
            />
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer py-1 font-semibold underline underline-offset-4">
                {zh ? '查看示范与提示' : 'Show model and tip'}
              </summary>
              <p className="my-2 leading-6" lang="en">
                {task.sample}
              </p>
              {task.tip}
            </details>
            <details className="text-sm">
              <summary className="cursor-pointer py-2">
                {zh ? '写提示词（选填）' : 'Add cue words (optional)'}
              </summary>
              <label>
                {zh ? '切换或重置时清空' : 'Cleared on reset or task change'}
                <textarea
                  rows={2}
                  maxLength={800}
                  className="mt-1 block w-full rounded-xl border p-3 text-base"
                />
              </label>
            </details>
            <fieldset className="mt-3">
              <legend className="mb-2 font-semibold">
                {zh
                  ? '说完后，勾选你做到的项'
                  : 'After speaking, tick what you did'}
              </legend>
              {[...task.checks, ''].map((item) => (
                <label
                  key={item}
                  className="flex min-h-10 cursor-pointer items-center gap-3 text-sm"
                >
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-emerald-700"
                    checked={
                      item ? !!checked?.includes(item) : checked?.length === 0
                    }
                    data-pvuv-event={event}
                    data-pvuv-step={event ? attempted.length + 1 : undefined}
                    onChange={(e) => {
                      if (event) setAttempted([...attempted, index]);
                      const next = { ...answers };
                      if (!item && !e.target.checked) delete next[index];
                      else if (!item) next[index] = [];
                      else if (e.target.checked)
                        next[index] = [...(checked ?? []), item];
                      else {
                        const rest = checked.filter((c) => c !== item);
                        if (rest.length) next[index] = rest;
                        else delete next[index];
                      }
                      setAnswers(next);
                      if (!checked)
                        nextButton.current?.scrollIntoView({
                          block: 'nearest',
                        });
                    }}
                  />
                  {item ||
                    (zh ? '还没做到，下一轮再试' : 'None yet. I’ll try again.')}
                </label>
              ))}
            </fieldset>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  const next = { ...answers };
                  delete next[index];
                  setAnswers(next);
                  move(index);
                }}
                className="inline-flex min-h-11 items-center gap-1 text-sm underline"
              >
                <RotateCcw size={15} />
                {zh ? '重练此题' : 'Reset task'}
              </button>
              <button
                type="button"
                disabled={busy || !checked}
                ref={nextButton}
                data-next
                data-pvuv-event={remaining < 0 ? 'guest_complete' : undefined}
                onClick={() => {
                  if (remaining < 0) {
                    setShowResults(true);
                    move(0);
                  } else move(remaining);
                }}
                className="inline-flex min-h-11 scroll-mb-5 items-center gap-2 rounded-full bg-emerald-800 px-5 font-semibold text-white disabled:opacity-45"
              >
                {remaining < 0
                  ? zh
                    ? '查看自评结果'
                    : 'See self-assessment'
                  : zh
                    ? '下一题'
                    : 'Next task'}
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

'use client';

import { useCallback, useContext, useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';

import type { ExamAudio } from '../lib/exam-audio';
import { ExamPlayback, ExamPlayer } from './exam-player';
import { VoiceControls } from './guest-practice';
import { GuidedPractice } from './guided-practice';

export type SpeakingTask = {
  label: string;
  question: string;
  seconds: number;
  prep?: number;
  repeat?: boolean;
  hint: string;
  sample: string;
  checks: string[];
  tip?: string;
};

type StudioProps = {
  tasks: SpeakingTask[];
  audio?: ExamAudio[];
  zh: boolean;
  tutor?: boolean;
};

export function PracticeStudio(props: StudioProps) {
  if (!props.tutor) return <ExamStudio {...props} />;
  return (
    <section
      id="try"
      aria-label={props.zh ? '免登录口语练习' : 'Free speaking drill'}
      className="scroll-mt-24 rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-xl shadow-emerald-950/5 sm:p-7 dark:border-white/15 dark:bg-zinc-900"
    >
      <GuidedPractice tasks={props.tasks} tutor zh={props.zh} />
    </section>
  );
}
function ExamStudio({ tasks, audio, zh }: StudioProps) {
  const [selected, setSelected] = useState(0);
  const [busy, setBusy] = useState(false);
  const [round, setRound] = useState(0);
  const [review, setReview] = useState(false);
  const [reveal, setReveal] = useState(false);
  const [checked, setChecked] = useState<string[]>([]);
  const task = tasks[selected];
  const playback = useContext(ExamPlayback);
  const { stop, setBusy: setPlaybackBusy } = playback ?? {};
  const onBusy = useCallback(
    (value: boolean) => {
      if (value) stop?.();
      setBusy(value);
      setPlaybackBusy?.(value);
    },
    [stop, setPlaybackBusy]
  );
  const tracks = audio?.[selected];

  function choose(i: number) {
    stop?.();
    setSelected(i);
    setRound((n) => n + 1);
    setReveal(false);
    setReview(false);
    setChecked([]);
  }
  const link =
    'inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4 text-emerald-800 dark:text-emerald-300';
  return (
    <section
      id="try"
      aria-label={zh ? '免登录口语练习' : 'Free speaking drill'}
      className="scroll-mt-24 rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-xl shadow-emerald-950/5 sm:p-7 dark:border-white/15 dark:bg-zinc-900"
    >
      <div className="flex flex-wrap gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-800">
        {tasks.map((item, i) => (
          <button
            type="button"
            key={item.label}
            disabled={busy}
            aria-pressed={i === selected}
            onClick={() => {
              if (i !== selected) choose(i);
            }}
            className={
              'min-h-11 flex-1 rounded-xl px-2 py-2 text-sm font-semibold ' +
              (i === selected
                ? 'bg-emerald-900 text-white shadow-sm'
                : 'hover:bg-emerald-800/10')
            }
          >
            {item.label}
          </button>
        ))}
      </div>
      <div key={round} className="mt-5">
        <div aria-live="polite">
          <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">
            {task.hint}
          </p>
          {task.repeat && (
            <button
              type="button"
              className={link}
              aria-expanded={reveal}
              onClick={() => setReveal(!reveal)}
            >
              {reveal
                ? zh
                  ? '隐藏原句'
                  : 'Hide sentence'
                : zh
                  ? '显示原句'
                  : 'Reveal sentence'}
            </button>
          )}
          {(!task.repeat || reveal) && (
            <p
              lang="en"
              className="mt-3 text-xl leading-snug font-semibold tracking-tight sm:text-2xl"
            >
              {task.question}
            </p>
          )}
        </div>
        {tracks && (
          <div className="mt-4">
            <ExamPlayer audio={tracks} zh={zh} />
          </div>
        )}
        <div
          className="mt-4"
          onPlayCapture={(event) => {
            if (
              playback &&
              event.target instanceof HTMLAudioElement &&
              !event.target.paused
            ) {
              playback.onRecordingPlay(event.target);
            }
          }}
        >
          <VoiceControls
            key={round}
            zh={zh}
            timed
            limit={task.seconds}
            prep={task.prep}
            question={tracks ? undefined : task.question}
            answer={!tracks && review && !task.repeat ? task.sample : undefined}
            onBusy={onBusy}
          />
        </div>
        <label className="mt-3 block text-sm font-medium">
          {zh
            ? '练习笔记（可选，换题清空）'
            : 'Practice notes (optional, cleared on a new task)'}
          <textarea
            rows={2}
            maxLength={800}
            placeholder={zh ? '记下几个提示词…' : 'Jot down a few key words…'}
            className="mt-2 block w-full rounded-xl border border-zinc-300 p-3 text-base dark:border-zinc-600"
          />
        </label>
        <button
          type="button"
          className={link + ' mt-2'}
          aria-expanded={review}
          onClick={() => setReview(!review)}
        >
          {review
            ? zh
              ? '收起示范'
              : 'Hide example'
            : zh
              ? '对照示范与自查'
              : 'Compare with an example'}
        </button>
        {review && (
          <div className="mt-2 rounded-xl bg-[#f4f7ef] p-4 text-zinc-950">
            <p className="mb-4 leading-7" lang="en">
              {task.sample}
            </p>
            <fieldset>
              <legend className="mb-2 font-semibold">
                {zh ? '回听后自查' : 'Self-check after replay'} ·{' '}
                {checked.length}/{task.checks.length}
              </legend>
              {task.checks.map((item) => (
                <label
                  key={item}
                  className="flex min-h-11 cursor-pointer items-start gap-3 py-2 text-sm leading-6"
                >
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0 accent-emerald-800"
                    checked={checked.includes(item)}
                    onChange={(e) =>
                      setChecked(
                        e.target.checked
                          ? [...checked, item]
                          : checked.filter((c) => c !== item)
                      )
                    }
                  />
                  {item}
                </label>
              ))}
            </fieldset>
            {checked.length === task.checks.length && (
              <p
                role="status"
                className="flex items-center gap-2 text-sm font-semibold text-emerald-800"
              >
                <Check size={18} />
                {zh
                  ? '已复盘，再试一次脱稿回答。'
                  : 'Review complete. Try again without notes.'}
              </p>
            )}
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            className={link + ' text-sm disabled:opacity-50'}
            disabled={busy}
            onClick={() => choose(selected)}
          >
            <RotateCcw size={15} />
            {zh ? '清空重练' : 'Reset task'}
          </button>
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-zinc-950 px-5 text-sm font-semibold text-white disabled:opacity-50 dark:bg-white dark:text-zinc-950"
            disabled={busy}
            onClick={() => choose((selected + 1) % tasks.length)}
          >
            {selected + 1 < tasks.length
              ? zh
                ? '下一题'
                : 'Next task'
              : zh
                ? '回到第一题'
                : 'Back to first task'}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </section>
  );
}

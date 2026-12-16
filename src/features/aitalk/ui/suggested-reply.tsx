'use client';

import { useRef, useState } from 'react';
import {
  ChevronDown,
  CornerDownLeft,
  Lightbulb,
  Square,
  Volume2,
} from 'lucide-react';
import { useLocale } from 'next-intl';

import {
  hasSuggestedReply,
  type SuggestedReplies,
} from '../lib/suggested-replies';
import { LineTools } from './line-tools';

export function SuggestedReply({
  suggestion,
  speechLocale,
  onSpeak,
  onUse,
  hasDraft,
  playing,
  disabled,
  onStop,
}: {
  suggestion: SuggestedReplies;
  speechLocale: string;
  onSpeak: (text: string, lang?: 'en-US' | 'en-GB') => void;
  onUse: (text: string) => void;
  hasDraft: boolean;
  playing: string | null;
  disabled: boolean;
  onStop: () => void;
}) {
  const zh = useLocale() === 'zh';
  const details = useRef<HTMLDetailsElement>(null);
  const [choice, setChoice] = useState(0);
  if (!hasSuggestedReply(suggestion)) return null;
  const english = /^en(-|$)/i.test(speechLocale);
  const replies = [
    [zh ? '常用' : 'Simple', suggestion.primary],
    [zh ? '正式' : 'Formal', suggestion.formal],
    [zh ? '拓展' : 'Creative', suggestion.interesting],
  ].filter(
    (item, index, all): item is [string, string] =>
      Boolean(item[1]) &&
      all.findIndex((other) => other[1] === item[1]) === index
  );

  const reply = replies[choice] ?? replies[0];
  if (!reply) return null;
  const text = reply[1];
  function exampleButton(accent?: 'en-GB' | 'en-US') {
    const current = playing === (accent ?? 'example');
    const Icon = current ? Square : Volume2;
    const label =
      accent === 'en-US'
        ? zh
          ? '美音'
          : 'US'
        : accent === 'en-GB'
          ? zh
            ? '英音'
            : 'UK'
          : zh
            ? '播放'
            : 'Play';
    return (
      <button
        type="button"
        onClick={() => (current ? onStop() : onSpeak(text, accent))}
        disabled={disabled}
        aria-pressed={current}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50 dark:text-emerald-200 dark:hover:bg-white/10"
      >
        <Icon className="size-4" />
        {current ? (zh ? '停止' : 'Stop') : label}
      </button>
    );
  }

  return (
    <details
      ref={details}
      className="group/answers mt-1 border-t border-emerald-900/10 dark:border-white/10"
      onToggle={(event) => {
        const panel = event.currentTarget;
        if (!panel.open) {
          if (playing) onStop();
          return;
        }
        panel.scrollIntoView({ block: 'nearest' });
      }}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300 [&::-webkit-details-marker]:hidden">
        <Lightbulb className="size-4" />
        {zh ? '参考回答' : 'Suggested reply'}
        <ChevronDown className="ml-auto size-4 group-open/answers:rotate-180" />
      </summary>
      <div className="mb-2 rounded-2xl bg-[#edf8f1] p-2 dark:bg-emerald-400/10">
        {replies.length > 1 && (
          <div
            role="group"
            aria-label={zh ? '回答风格' : 'Reply style'}
            className="flex flex-wrap items-center gap-1"
          >
            {replies.map(([label, value], index) => (
              <button
                key={value}
                type="button"
                aria-pressed={text === value}
                onClick={() => {
                  if (playing) onStop();
                  setChoice(index);
                }}
                className="min-h-11 min-w-11 flex-1 rounded-xl px-1 text-xs font-semibold text-zinc-600 aria-pressed:bg-white aria-pressed:text-emerald-800 aria-pressed:shadow-sm dark:text-zinc-300 dark:aria-pressed:bg-emerald-900 dark:aria-pressed:text-white"
              >
                {label}
              </button>
            ))}
          </div>
        )}
        {suggestion.hint && (
          <p className="mt-2 px-1 text-sm leading-snug text-zinc-600 dark:text-zinc-300">
            {suggestion.hint}
          </p>
        )}
        <p
          aria-live="polite"
          dir="auto"
          className="px-1 pt-2 text-base leading-relaxed font-medium wrap-anywhere whitespace-pre-wrap"
        >
          {text}
        </p>
        <div className="flex flex-wrap items-center justify-between">
          <div className="flex flex-wrap items-center">
            {exampleButton(english ? 'en-US' : undefined)}
            {english && exampleButton('en-GB')}
          </div>
          <LineTools key={text} text={text} />
        </div>
        <button
          type="button"
          disabled={disabled}
          className="mt-1 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
          onClick={() => {
            if (details.current) details.current.open = false;
            onUse(text);
          }}
        >
          <CornerDownLeft className="size-4" />
          {hasDraft
            ? zh
              ? '追加到草稿'
              : 'Add to draft'
            : zh
              ? '填入输入框'
              : 'Use this reply'}
        </button>
      </div>
    </details>
  );
}

export function HowToTalkCard() {
  const zh = useLocale() === 'zh';
  const steps = zh
    ? [
        '听导师提问，语速太快可以调到 0.8×。',
        '没有思路时，展开参考回答，试听不同的表达。',
        '用自己的话回答，或填入示例后修改。',
      ]
    : [
        'Listen to your tutor. Try 0.8× if you need more time.',
        'Open Suggested reply to hear an example.',
        'Answer in your own words or edit the example.',
      ];
  return (
    <section className="mt-4 rounded-3xl border border-emerald-950/10 bg-emerald-50/70 p-4 dark:border-white/10 dark:bg-emerald-500/10">
      <h2 className="text-sm font-black text-emerald-900 dark:text-emerald-100">
        {zh ? '如何回答' : 'How to answer'}
      </h2>
      <ol className="mt-2 grid gap-1 text-sm leading-6 text-emerald-950/80 dark:text-emerald-50/80">
        {steps.map((step, index) => (
          <li key={step}>
            {index + 1}. {step}
          </li>
        ))}
      </ol>
    </section>
  );
}

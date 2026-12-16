'use client';

import { Volume2 } from 'lucide-react';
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
}: {
  suggestion: SuggestedReplies;
  speechLocale: string;
  onSpeak: (text: string, lang?: 'en-US' | 'en-GB') => void;
  onUse: (text: string) => void;
}) {
  const zh = useLocale() === 'zh';
  if (!hasSuggestedReply(suggestion)) return null;
  const english = /^en(-|$)/i.test(speechLocale);
  const replies = [
    [zh ? '常用' : 'Primary', suggestion.primary],
    [zh ? '正式' : 'Formal', suggestion.formal],
    [zh ? '拓展' : 'Interesting', suggestion.interesting],
  ].filter(
    (item, index, all): item is [string, string] =>
      Boolean(item[1]) &&
      all.findIndex((other) => other[1] === item[1]) === index
  );

  return (
    <details
      onToggle={(event) => {
        const panel = event.currentTarget;
        if (panel.open) panel.scrollIntoView({ block: 'start' });
      }}
      className="mt-2 rounded-2xl border border-emerald-950/10 bg-white px-3 py-2 dark:border-white/10 dark:bg-zinc-950"
    >
      <summary className="cursor-pointer text-sm font-bold text-emerald-700 dark:text-emerald-300">
        {zh ? '参考回答' : 'Suggested reply'}
      </summary>
      {suggestion.hint ? (
        <p className="mt-2 text-xs leading-5 text-zinc-500">
          {suggestion.hint}
        </p>
      ) : null}
      <div className="mt-2 grid gap-2">
        {replies.map(([label, text]) => (
          <div
            key={label}
            className="rounded-xl bg-zinc-50 px-3 py-2 dark:bg-white/5"
          >
            <div className="text-xs font-black text-zinc-500">{label}</div>
            <p className="mt-1 text-sm leading-6 text-zinc-900 dark:text-zinc-50">
              {text}
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => onSpeak(text, english ? 'en-US' : undefined)}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-bold text-zinc-600 hover:bg-white dark:text-zinc-300"
              >
                <Volume2 className="size-3.5" />
                {english ? 'US' : 'Play'}
              </button>
              {english && (
                <button
                  type="button"
                  onClick={() => onSpeak(text, 'en-GB')}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-xs font-bold text-zinc-600 hover:bg-white dark:text-zinc-300"
                >
                  <Volume2 className="size-3.5" />
                  UK
                </button>
              )}
              <button
                type="button"
                onClick={() => onUse(text)}
                className="ml-auto inline-flex min-h-11 items-center rounded-lg px-2 text-xs font-bold text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300"
              >
                {zh ? '使用此回答' : 'Use this reply'}
              </button>
            </div>
            <LineTools key={text} text={text} />
          </div>
        ))}
      </div>
    </details>
  );
}

export function HowToTalkCard() {
  const zh = useLocale() === 'zh';
  const steps = zh
    ? [
        '读一遍导师的问题。',
        '需要提示时，展开参考回答。',
        '听一遍，再用自己的话说出来。',
      ]
    : [
        'Read the teacher question.',
        'Open Suggested reply and choose an example.',
        'Listen, then say it in your own words.',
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

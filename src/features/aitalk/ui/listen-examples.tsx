'use client';

import { Square, Volume2 } from 'lucide-react';
import { useLocale } from 'next-intl';

import { LineTools } from './line-tools';
import { useSpeaker } from './use-speaker';

export function ListenExamples({
  lines,
  lang,
}: {
  lines: string[];
  lang: string;
}) {
  const zh = useLocale() === 'zh';
  const { playing, failed, speak } = useSpeaker();
  return (
    <div className="grid gap-3">
      {lines.map((text, i) => (
        <div key={i} className="rounded-2xl bg-emerald-50 p-4 dark:bg-white/5">
          <p
            lang={lang}
            dir="auto"
            className="text-base leading-relaxed font-medium"
          >
            {text}
          </p>
          <LineTools text={text}>
            <button
              type="button"
              onClick={() => speak(text, lang)}
              aria-pressed={playing === text}
              className="mt-1 mr-1 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-700 px-3 text-sm font-bold text-white hover:bg-emerald-800"
            >
              {playing === text ? (
                <Square className="size-4 fill-current" />
              ) : (
                <Volume2 className="size-4" />
              )}
              {playing === text ? (zh ? '停止' : 'Stop') : zh ? '播放' : 'Play'}
              <span className="sr-only"> {i + 1}</span>
            </button>
          </LineTools>
        </div>
      ))}
      {failed && (
        <p role="alert" className="text-sm text-red-600">
          {zh ? '播放失败，请重试。' : 'Could not play the example. Try again.'}
        </p>
      )}
    </div>
  );
}

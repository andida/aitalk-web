'use client';

import { useEffect, useState } from 'react';
import { ChevronDown, Volume2, VolumeX } from 'lucide-react';

import { recordingTime, speechSpeeds } from '../lib/practice-controls';

export function RecordingClock() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(
      () => setSeconds(Math.floor((performance.now() - start) / 1000)),
      500
    );
    return () => window.clearInterval(timer);
  }, []);
  return (
    <span className="inline-flex items-center gap-1.5 font-semibold text-red-700 tabular-nums dark:text-red-300">
      <span className="size-2 rounded-full bg-red-600 motion-safe:animate-pulse" />
      {recordingTime(seconds)}
    </span>
  );
}

export function PlaybackControls({
  zh,
  auto,
  rate,
  onAuto,
  onSpeed,
}: {
  zh: boolean;
  auto: boolean;
  rate: string;
  onAuto: () => void;
  onSpeed: (value: string) => void;
}) {
  const label = zh ? '自动朗读' : 'Auto-play';
  const speed = zh ? '朗读速度' : 'Playback speed';
  const Icon = auto ? Volume2 : VolumeX;
  return (
    <div className="flex shrink-0 items-center gap-1 text-sm font-semibold">
      <button
        type="button"
        aria-pressed={auto}
        aria-label={label}
        title={label}
        onClick={onAuto}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-xl px-2 text-zinc-600 hover:bg-emerald-100/70 aria-pressed:text-emerald-800 dark:text-zinc-300 dark:hover:bg-white/10 dark:aria-pressed:text-emerald-300"
      >
        <Icon className="size-[18px]" />
        <span className="hidden min-[390px]:inline">{label}</span>
      </button>
      <label className="relative flex min-h-11 cursor-pointer items-center gap-0.5 rounded-xl px-2 text-emerald-800 focus-within:ring-2 focus-within:ring-emerald-600 hover:bg-emerald-100/70 dark:text-emerald-300 dark:hover:bg-white/10">
        <span aria-hidden className="tabular-nums">
          {rate}×
        </span>
        <ChevronDown aria-hidden className="size-3.5" />
        <select
          className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
          aria-label={speed}
          value={rate}
          onChange={(event) => onSpeed(event.target.value)}
        >
          {speechSpeeds.map((value) => (
            <option value={value} key={value}>
              {value}×
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

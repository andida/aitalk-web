'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';

import examples from './examples.json';

export function RepeatPractice({ zh }: { zh: boolean }) {
  const [index, setIndex] = useState(0);
  const [speaking, setSpeaking] = useState<number | null>(null);
  const current = useRef<SpeechSynthesisUtterance | null>(null);
  const [error, setError] = useState(false);
  const prefix = zh ? '/zh' : '';
  const last = index === examples.length - 1;

  useEffect(() => {
    const voice = window.speechSynthesis;
    voice?.getVoices();
    function cleanup() {
      if (current.current) {
        current.current = null;
        voice?.cancel();
        setSpeaking(null);
      }
    }
    window.addEventListener('pagehide', cleanup);
    return () => {
      window.removeEventListener('pagehide', cleanup);
      cleanup();
    };
  }, []);

  function stop() {
    current.current = null;
    window.speechSynthesis?.cancel();
    setSpeaking(null);
    setError(false);
  }

  function listen(rate: number) {
    stop();
    if (speaking === rate) return;
    const synth = window.speechSynthesis;
    const voice = synth
      ?.getVoices()
      .find((v) => v.localService && /^en(?:[-_]|$)/i.test(v.lang));
    if (!voice || !window.SpeechSynthesisUtterance) {
      setError(true);
      return;
    }
    const line = new SpeechSynthesisUtterance(examples[index][0]);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = rate;
    line.onend = line.onerror = (event: SpeechSynthesisEvent) => {
      if (current.current !== line) return;
      current.current = null;
      setSpeaking(null);
      setError(event.type === 'error');
    };
    current.current = line;
    setSpeaking(rate);
    synth.speak(line);
  }

  function jump(next: number) {
    stop();
    setIndex(next);
  }

  return (
    <main
      lang={zh ? 'zh-CN' : 'en'}
      className="grid min-h-dvh place-items-center bg-[#f7f8f4] px-4 py-8 text-zinc-950 dark:bg-zinc-950 dark:text-white"
    >
      <div className="w-full max-w-md">
        <a
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300"
          href={prefix + '/login'}
        >
          <ArrowLeft className="size-4" /> {zh ? '返回登录' : 'Back to sign in'}
        </a>
        <section className="rounded-3xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between text-sm font-semibold text-emerald-800 dark:text-emerald-300">
            <h1>{zh ? '免登录跟读' : 'Practice without signing in'}</h1>
            <span className="tabular-nums">
              {index + 1} / {examples.length}
            </span>
          </div>
          <progress
            className="mt-3 h-1.5 w-full accent-emerald-700"
            value={index + 1}
            max={examples.length}
            aria-label={zh ? '练习进度' : 'Progress'}
          />
          <div className="my-7 min-h-36" aria-live="polite" aria-atomic="true">
            <p
              lang="en"
              className="text-3xl leading-tight font-semibold tracking-tight"
            >
              {examples[index][0]}
            </p>
            {zh && (
              <p className="mt-3 text-lg text-zinc-600 dark:text-zinc-300">
                {examples[index][1]}
              </p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[1, 0.75].map((rate) => (
              <button
                type="button"
                key={rate}
                onClick={() => listen(rate)}
                className={
                  'flex min-h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold ' +
                  (rate === 1
                    ? 'bg-emerald-800 text-white'
                    : 'bg-emerald-50 text-emerald-900')
                }
              >
                {speaking === rate ? (
                  <Square className="size-4" />
                ) : (
                  <Volume2 className="size-4" />
                )}
                {speaking === rate
                  ? zh
                    ? '停止'
                    : 'Stop'
                  : zh
                    ? '朗读'
                    : 'Listen'}{' '}
                {rate}×
              </button>
            ))}
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm">
              {zh
                ? '未能播放本机英语语音，可安装英语语音包或看句子跟读。'
                : 'Local voice unavailable. Install an English voice or read aloud on your own.'}
            </p>
          )}
          <div className="mt-5 flex justify-between border-t pt-3 text-sm font-medium">
            <button
              className="flex min-h-12 items-center gap-1 disabled:opacity-40"
              disabled={!index}
              onClick={() => jump(index - 1)}
            >
              <ChevronLeft className="size-4" /> {zh ? '上一句' : 'Previous'}
            </button>
            <button
              className="flex min-h-12 items-center gap-1"
              onClick={() => jump(last ? 0 : index + 1)}
            >
              {last ? (zh ? '再练一次' : 'Start over') : zh ? '下一句' : 'Next'}
              {last ? (
                <RotateCcw className="size-4" />
              ) : (
                <ChevronRight className="size-4" />
              )}
            </button>
          </div>
        </section>
        <p className="mt-5 text-center text-sm text-zinc-600 dark:text-zinc-300">
          {zh ? '本机跟读，不录音。' : 'Practice on this device. No recording.'}
        </p>
        <footer className="flex justify-center gap-5 text-sm text-emerald-800 dark:text-emerald-300">
          <a className="py-3" href={prefix + '/terms-of-service'}>
            {zh ? '用户协议' : 'Terms of Service'}
          </a>
          <a className="py-3" href={prefix + '/privacy-policy'}>
            {zh ? '隐私政策' : 'Privacy Policy'}
          </a>
        </footer>
      </div>
    </main>
  );
}

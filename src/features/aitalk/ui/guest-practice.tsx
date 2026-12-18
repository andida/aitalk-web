'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Mic,
  RotateCcw,
  Square,
  Volume2,
} from 'lucide-react';

import type { GuestTurn } from './guest-drills';

const limit = 30;
const control =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-50';
const primary = control + ' bg-emerald-800 text-white hover:bg-emerald-900';
const secondary =
  control +
  ' bg-zinc-100 text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-white';

function VoiceControls({
  zh,
  question,
  answer,
  onBusy,
}: {
  zh: boolean;
  question: string;
  answer?: string;
  onBusy: (busy: boolean) => void;
}) {
  const [mode, setMode] = useState<
    'idle' | 'asking' | 'recording' | 'finishing'
  >('idle');
  const [speech, setSpeech] = useState('');
  const [clip, setClip] = useState('');
  const [message, setMessage] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  const playback = useRef<HTMLAudioElement>(null);
  const utterance = useRef<SpeechSynthesisUtterance | null>(null);
  const pending = useRef<symbol | null>(null);

  function silence() {
    if (utterance.current) {
      utterance.current = null;
      window.speechSynthesis.cancel();
      setSpeech('');
    }
    playback.current?.pause();
  }

  useEffect(() => {
    return () => {
      pending.current = null;
      if (utterance.current) {
        utterance.current = null;
        window.speechSynthesis.cancel();
      }
      const active = recorder.current;
      recorder.current = null;
      active?.stream.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(
    () => () => {
      if (clip) URL.revokeObjectURL(clip);
    },
    [clip]
  );

  function stop() {
    const active = recorder.current;
    if (active?.state === 'recording') {
      setMode('finishing');
      active.stop();
      active.stream.getTracks().forEach((t) => t.stop());
    }
  }

  useEffect(() => {
    if (mode !== 'recording') return;
    const timer = window.setTimeout(stop, limit * 1000);
    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hide);
    };
  }, [mode]);

  function speak(text: string) {
    silence();
    setMessage('');
    if (speech === text) return;
    const unavailable = zh
      ? '此浏览器无法朗读，请参照文字练习。'
      : 'Audio unavailable here. You can still practice with the text.';
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setMessage(unavailable);
      return;
    }
    const line = new SpeechSynthesisUtterance(text);
    line.lang = 'en-US';
    line.rate = 0.9;
    line.onend = line.onerror = (event: SpeechSynthesisEvent) => {
      if (utterance.current !== line) return;
      utterance.current = null;
      setSpeech('');
      if (event.type === 'error') setMessage(unavailable);
    };
    utterance.current = line;
    setSpeech(text);
    window.speechSynthesis.speak(line);
  }

  function reset() {
    setMode('idle');
    onBusy(false);
  }

  async function record() {
    if (mode === 'recording') {
      stop();
      return;
    }
    if (mode === 'asking') {
      pending.current = null;
      reset();
      return;
    }
    silence();
    setMessage('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setMessage(
        zh
          ? '此浏览器不支持录音，仍可听示范和选答案。'
          : 'Recording unavailable. You can still listen and choose a reply.'
      );
      return;
    }
    const attempt = Symbol();
    pending.current = attempt;
    setMode('asking');
    onBusy(true);
    let stream: MediaStream | undefined;
    const error = zh
      ? '无法录音，请检查麦克风权限或直接朗读。'
      : 'Could not record. Check microphone access or say your answer aloud.';
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (pending.current !== attempt || document.hidden) {
        stream.getTracks().forEach((t) => t.stop());
        if (pending.current === attempt) reset();
        return;
      }
      const active = new MediaRecorder(stream);
      recorder.current = active;
      const parts: Blob[] = [];
      active.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      active.onerror = () => {
        active.stream.getTracks().forEach((t) => t.stop());
        if (recorder.current !== active) return;
        recorder.current = null;
        setMessage(error);
        reset();
      };
      active.onstop = () => {
        active.stream.getTracks().forEach((t) => t.stop());
        if (recorder.current !== active) return;
        recorder.current = null;
        if (parts.length)
          setClip(
            URL.createObjectURL(
              new Blob(parts, { type: active.mimeType || parts[0].type })
            )
          );
        else setMessage(error);
        reset();
      };
      active.start();
      setMode('recording');
    } catch {
      stream?.getTracks().forEach((t) => t.stop());
      if (pending.current === attempt) {
        recorder.current = null;
        setMessage(error);
        reset();
      }
    }
  }

  function listen(text: string, label: string) {
    return (
      <button
        type="button"
        className={secondary}
        disabled={mode !== 'idle'}
        onClick={() => speak(text)}
      >
        {speech === text ? <Square size={16} /> : <Volume2 size={17} />}
        {speech === text ? (zh ? '停止朗读' : 'Stop audio') : label}
      </button>
    );
  }
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        {listen(question, zh ? '听问题' : 'Listen')}
        <button
          type="button"
          className={
            mode === 'recording' ? control + ' bg-red-700 text-white' : primary
          }
          onClick={record}
          disabled={mode === 'finishing'}
        >
          {mode === 'recording' ? <Square size={15} /> : <Mic size={17} />}
          {mode === 'asking'
            ? zh
              ? '取消'
              : 'Cancel'
            : mode === 'recording'
              ? zh
                ? '停止录音'
                : 'Stop recording'
              : clip
                ? zh
                  ? '重新录音'
                  : 'Record again'
                : zh
                  ? '录下回答'
                  : 'Record reply'}
        </button>
        {answer && listen(answer, zh ? '听示范' : 'Hear reply')}
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-600 dark:text-zinc-300">
        {zh
          ? '可选录音，最长 30 秒。仅本页回放，换题时清除。'
          : 'Optional 30s recording. Stays on this page and clears on the next question.'}
      </p>
      {clip && mode === 'idle' && (
        <div className="mt-2 flex items-center gap-2">
          <audio
            className="h-10 min-w-0 flex-1"
            controls
            src={clip}
            ref={playback}
            aria-label={zh ? '我的录音' : 'My reply'}
            onPlay={() => {
              if (utterance.current) {
                utterance.current = null;
                window.speechSynthesis.cancel();
                setSpeech('');
              }
            }}
          />
          <button
            type="button"
            onClick={() => setClip('')}
            className="min-h-11 text-sm underline"
          >
            {zh ? '清除' : 'Clear'}
          </button>
        </div>
      )}
      <p role="status" className="text-sm text-amber-800 dark:text-amber-200">
        {message}
      </p>
    </div>
  );
}

export function GuestPractice({
  zh,
  turns,
  title,
}: {
  zh: boolean;
  turns: GuestTurn[];
  title: string;
}) {
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const question = useRef<HTMLParagraphElement>(null);
  const turn = turns[index];
  const last = index === turns.length - 1;
  const correct = choice === turn.correct;
  return (
    <section
      id="try"
      aria-label={title}
      className="scroll-mt-24 rounded-3xl border border-emerald-900/15 bg-white p-5 text-left shadow-xl shadow-emerald-950/5 sm:p-7 dark:border-white/15 dark:bg-zinc-900"
    >
      <div className="flex items-center justify-between gap-3 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
        <span>{title}</span>
        <span className="shrink-0 tabular-nums">
          {index + 1} / {turns.length}
        </span>
      </div>
      <div className="mt-3 flex gap-1" aria-hidden="true">
        {turns.map((t, i) => (
          <span
            key={t.question}
            className={
              'h-1 flex-1 rounded-full ' +
              (i <= index
                ? 'bg-emerald-600'
                : 'bg-emerald-100 dark:bg-zinc-700')
            }
          />
        ))}
      </div>
      <p
        ref={question}
        tabIndex={-1}
        lang="en"
        className="mt-5 mb-4 text-xl leading-snug font-semibold tracking-tight outline-none sm:text-2xl"
      >
        {turn.question}
      </p>
      <VoiceControls
        key={index}
        zh={zh}
        question={turn.question}
        answer={choice === null ? undefined : turn.choices[turn.correct]}
        onBusy={setBusy}
      />
      <p className="mt-5 mb-2 text-sm font-medium">
        {zh
          ? '先开口，再选一句更合适的回答。'
          : 'Say it first. Which reply fits best?'}
      </p>
      <div className="grid gap-2">
        {turn.choices.map((line, i) => (
          <button
            key={line}
            type="button"
            lang="en"
            aria-pressed={choice === i}
            onClick={() => setChoice(i)}
            className={
              'flex min-h-12 items-center gap-3 rounded-xl border p-3 text-left text-sm leading-5 sm:text-base ' +
              (choice !== i
                ? 'border-zinc-200 hover:border-emerald-600 dark:border-zinc-700'
                : correct
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                  : 'border-amber-500 bg-amber-50 text-amber-950')
            }
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-zinc-100 text-xs font-bold text-zinc-800">
              {correct && choice === i ? <Check size={14} /> : i ? 'B' : 'A'}
            </span>
            {line}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {choice !== null && (
          <div className="mt-4 text-sm leading-6">
            <strong>
              {correct
                ? zh
                  ? '选对了。'
                  : 'Good choice. '
                : zh
                  ? '再试一次。'
                  : 'Try again. '}
            </strong>
            {zh ? turn.whyZh : turn.why}
          </div>
        )}
      </div>
      {correct && (
        <button
          type="button"
          disabled={busy}
          className={primary + ' mt-3'}
          onClick={() => {
            setChoice(null);
            setIndex(last ? 0 : index + 1);
            question.current?.focus();
          }}
        >
          {last
            ? zh
              ? '完成，再练一次'
              : 'Done · Practice again'
            : zh
              ? '下一题'
              : 'Next question'}
          {last ? <RotateCcw size={16} /> : <ArrowRight size={16} />}
        </button>
      )}
    </section>
  );
}

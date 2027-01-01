'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Mic, Square, Volume2 } from 'lucide-react';

import { requireAdultPractice } from '../lib/learner-access';
import type { GuestTurn } from './guest-drills';
import { GuestReview } from './guest-review';

const control =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-50';
const primary = control + ' bg-emerald-800 text-white hover:bg-emerald-900';
const secondary =
  control +
  ' bg-zinc-100 text-zinc-900 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-white';

export function VoiceControls({
  zh,
  question,
  answer,
  onBusy,
  limit = 30,
  prep = 0,
  timed = false,
}: {
  zh: boolean;
  question?: string;
  answer?: string;
  onBusy: (busy: boolean) => void;
  limit?: number;
  prep?: number;
  timed?: boolean;
}) {
  const [mode, setMode] = useState<
    'idle' | 'asking' | 'recording' | 'finishing' | 'preparing' | 'speaking'
  >('idle');
  const [remaining, setRemaining] = useState(0);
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

    function hide() {
      if (document.hidden) stop();
    }
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
    };
  }, [mode]);

  const running =
    mode === 'preparing' || mode === 'speaking' || mode === 'recording';
  const duration = mode === 'preparing' ? prep : limit;
  useEffect(() => {
    if (!running) return;
    const end = Date.now() + duration * 1000;
    const tick = window.setInterval(() => {
      setRemaining(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
    }, 250);
    const timeout = window.setTimeout(() => {
      if (mode === 'recording') stop();
      else {
        setMode('idle');
        onBusy(false);
      }
      setMessage(
        mode === 'preparing'
          ? zh
            ? '准备结束。请选择录音或只计时。'
            : 'Ready. Record your reply or start the speaking timer.'
          : zh
            ? '时间到，回顾一次自己的回答。'
            : 'Time is up. Review your answer.'
      );
    }, duration * 1000);
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(tick);
    };
  }, [mode, duration, running, zh, onBusy]);

  function startClock(prepare: boolean) {
    if (!requireAdultPractice()) return;
    silence();
    setMessage('');
    setRemaining(prepare ? prep : limit);
    setMode(prepare ? 'preparing' : 'speaking');
    onBusy(true);
  }

  function speak(text: string) {
    if (!requireAdultPractice()) return;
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
    if (!requireAdultPractice()) return;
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
      setRemaining(limit);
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
      {timed && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-emerald-950">
          <div className="text-sm font-medium">
            {mode === 'preparing'
              ? zh
                ? '准备中'
                : 'Preparation'
              : mode === 'recording'
                ? zh
                  ? '正在录音'
                  : 'Recording'
                : mode === 'speaking'
                  ? zh
                    ? '仅计时'
                    : 'Timer only'
                  : zh
                    ? '回答时间'
                    : 'Speaking time'}
          </div>
          <span
            role="timer"
            className="font-mono text-2xl font-semibold tabular-nums"
          >
            {Math.floor((running ? remaining : limit) / 60)}:
            {String((running ? remaining : limit) % 60).padStart(2, '0')}
          </span>
          <progress
            aria-label={zh ? '剩余时间' : 'Time left'}
            className="h-1.5 w-full accent-emerald-700"
            max={duration}
            value={running ? remaining : duration}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {question && listen(question, zh ? '听问题' : 'Listen')}
        <button
          type="button"
          className={
            mode === 'recording' ? control + ' bg-red-700 text-white' : primary
          }
          onClick={record}
          disabled={
            mode === 'finishing' || mode === 'preparing' || mode === 'speaking'
          }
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
        {timed && mode === 'idle' && (
          <>
            {prep > 0 && (
              <button
                type="button"
                className={secondary}
                onClick={() => startClock(true)}
              >
                {zh ? '准备 ' + prep + ' 秒' : 'Prepare ' + prep + 's'}
              </button>
            )}
            <button
              type="button"
              className={secondary}
              onClick={() => startClock(false)}
            >
              {zh ? '只计时' : 'Timer only'}
            </button>
          </>
        )}
        {(mode === 'preparing' || mode === 'speaking') && (
          <button type="button" className={primary} onClick={reset}>
            {zh ? '结束计时' : 'Stop timer'}
          </button>
        )}
        {answer && listen(answer, zh ? '听示范' : 'Hear reply')}
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-600 dark:text-zinc-300">
        {zh
          ? '可选录音，最长 ' + limit + ' 秒。仅本页回放，换题时清除。'
          : 'Optional ' +
            limit +
            's recording. Stays on this page and clears on the next question.'}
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
  turns: initialTurns,
  topics,
  title,
  scene,
  onComplete,
  onRecordingChange,
  notes = false,
}: {
  zh: boolean;
  turns: GuestTurn[];
  topics?: {
    initialLabel: string;
    alternatives: { label: string; turns: GuestTurn[] }[];
  };
  title: string;
  scene?: React.ReactNode;
  onComplete?: (firstCorrect: readonly boolean[]) => void;
  onRecordingChange?: (busy: boolean) => void;
  notes?: boolean;
}) {
  const [review, setReview] = useState<boolean[] | null>(null);
  const firstCorrect = useRef<boolean[]>([]);
  const pane = useRef<HTMLElement>(null);
  function reveal() {
    requestAnimationFrame(() => {
      pane.current?.focus({ preventScroll: true });
      pane.current?.scrollIntoView({ block: 'start' });
    });
  }
  const [topic, setTopic] = useState(0);
  const turns = topics?.alternatives[topic - 1]?.turns ?? initialTurns;
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const reportBusy = useCallback(
    (value: boolean) => {
      setBusy(value);
      onRecordingChange?.(value);
    },
    [onRecordingChange]
  );
  const question = useRef<HTMLParagraphElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const turn = turns[index];
  const last = index === turns.length - 1;
  const correct = choice === turn.correct;
  return (
    <section
      id={onComplete ? 'trial-question' : 'try'}
      ref={pane}
      tabIndex={-1}
      aria-label={title}
      className="scroll-mt-24 rounded-3xl border border-emerald-900/15 bg-white p-5 text-left shadow-xl shadow-emerald-950/5 sm:p-7 dark:border-white/15 dark:bg-zinc-900"
    >
      {review ? (
        <GuestReview
          zh={zh}
          scene={topics ? 'partner' : 'free'}
          retry={() => {
            firstCorrect.current = [];
            setReview(null);
            setIndex(0);
            setChoice(null);
            reveal();
          }}
        >
          <p className="font-semibold">
            {zh ? '首次答对' : 'Correct on the first try'} ·{' '}
            {review.filter(Boolean).length} / {turns.length}
          </p>
          <ol className="space-y-3">
            {turns.map((t, i) => (
              <li
                key={t.question}
                className="rounded-xl bg-emerald-50 p-3 text-emerald-950"
              >
                <p lang="en" className="font-semibold">
                  {i + 1}. {t.choices[t.correct]}
                </p>
                {!review[i] && (
                  <p className="mt-1 text-sm">{zh ? t.whyZh : t.why}</p>
                )}
              </li>
            ))}
          </ol>
        </GuestReview>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
            {scene && (
              <div className="flex items-center gap-3">
                {scene}
                <div>
                  <div className="text-xs font-semibold tracking-widest uppercase">
                    {zh ? '场景试练' : 'Practice scene'}
                  </div>
                  <div className="mt-1 text-base font-bold tracking-tight text-teal-950 sm:text-xl dark:text-white">
                    {title}
                  </div>
                </div>
              </div>
            )}
            {!scene && <span>{title}</span>}
            <span className="shrink-0 tabular-nums">
              {index + 1} / {turns.length}
            </span>
          </div>
          {topics && (
            <div
              role="group"
              aria-label={zh ? '选择对话场景' : 'Choose a conversation topic'}
              className="mt-3 flex flex-wrap gap-2"
            >
              {[
                topics.initialLabel,
                ...topics.alternatives.map((t) => t.label),
              ].map((label, i) => (
                <button
                  key={label}
                  type="button"
                  disabled={busy}
                  aria-pressed={topic === i}
                  className={topic === i ? primary : secondary}
                  onClick={() => {
                    if (topic === i) return;
                    firstCorrect.current = [];
                    setTopic(i);
                    setChoice(null);
                    setIndex(0);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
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
            aria-live="polite"
            ref={question}
            tabIndex={-1}
            lang="en"
            className="mt-5 mb-4 scroll-mt-24 text-xl leading-snug font-semibold tracking-tight outline-none sm:text-2xl"
          >
            {turn.question}
          </p>
          {notes && (
            <details key={'notes-' + turn.question} className="mb-3 text-sm">
              <summary className="cursor-pointer py-1 font-medium">
                {zh ? '写草稿（选填）' : 'Draft a reply (optional)'}
              </summary>
              <label className="mt-2 block text-sm">
                {zh
                  ? '切换题目或场景时清空'
                  : 'Cleared when you change questions or topics'}
                <textarea
                  key={turn.question}
                  rows={2}
                  maxLength={500}
                  className="mt-2 block w-full rounded-xl border p-3 text-base"
                  placeholder={
                    zh ? '试着加一个细节…' : 'Add one detail of your own…'
                  }
                />
              </label>
            </details>
          )}
          <VoiceControls
            key={turn.question}
            zh={zh}
            question={turn.question}
            answer={choice === null ? undefined : turn.choices[turn.correct]}
            onBusy={reportBusy}
          />
          <p className="mt-5 mb-2 text-sm font-medium">
            {zh
              ? '选一句更合适的回答。无需录音。'
              : 'Which reply fits best? Recording is optional.'}
          </p>
          <div className="grid gap-2">
            {turn.choices.map((line, i) => (
              <button
                key={line}
                type="button"
                lang="en"
                aria-pressed={choice === i}
                data-pvuv-step={choice === null ? index + 1 : undefined}
                data-pvuv-event={
                  choice === null
                    ? index === 0
                      ? 'guest_start'
                      : 'guest_progress'
                    : undefined
                }
                onClick={() => {
                  if (!requireAdultPractice()) return;
                  firstCorrect.current[index] ??= i === turn.correct;
                  setChoice(i);
                  requestAnimationFrame(() => {
                    nextButton.current?.scrollIntoView({ block: 'nearest' });
                  });
                }}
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
                  {correct && choice === i ? (
                    <Check size={14} />
                  ) : i ? (
                    'B'
                  ) : (
                    'A'
                  )}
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
                      ? '推荐说法：'
                      : 'Try this: '}
                </strong>
                {!correct && (
                  <span lang="en" className="font-semibold">
                    {turn.choices[turn.correct]}{' '}
                  </span>
                )}
                {zh ? turn.whyZh : turn.why}
              </div>
            )}
          </div>
          {choice !== null && (
            <button
              type="button"
              disabled={busy}
              ref={nextButton}
              className={primary + ' mt-3 scroll-mb-5'}
              data-pvuv-event={last ? 'guest_complete' : undefined}
              onClick={() => {
                if (last) {
                  if (onComplete) onComplete(firstCorrect.current);
                  else {
                    setReview([...firstCorrect.current]);
                    reveal();
                  }
                  return;
                }
                setChoice(null);
                setIndex(index + 1);
                requestAnimationFrame(() => {
                  question.current?.focus({ preventScroll: true });
                  question.current?.scrollIntoView({ block: 'start' });
                });
              }}
            >
              {last
                ? zh
                  ? '查看练习结果'
                  : 'See results'
                : zh
                  ? '下一题'
                  : 'Next question'}
              <ArrowRight size={16} />
            </button>
          )}
        </>
      )}
    </section>
  );
}

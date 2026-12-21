'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ChevronDown,
  LoaderCircle,
  Pause,
  Play,
  Repeat1,
  RotateCcw,
} from 'lucide-react';

import type { ExamAudio, ExamTrack } from '../lib/exam-audio';

function usePlayback() {
  const player = useRef<HTMLAudioElement>(null);
  const recording = useRef<HTMLAudioElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [track, setTrack] = useState<ExamTrack>();
  const [status, setStatus] = useState<
    'paused' | 'loading' | 'playing' | 'error'
  >('paused');
  const [position, setPosition] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [loop, setLoop] = useState(false);

  const stop = useCallback(() => {
    player.current?.pause();
    recording.current?.pause();
    recording.current = null;
    setPosition(0);
    setStatus('paused');
    setTrack(undefined);
  }, []);

  useEffect(() => {
    const audio = player.current!;
    const pause = () => {
      if (document.hidden) audio.pause();
    };
    document.addEventListener('visibilitychange', pause);
    return () => {
      document.removeEventListener('visibilitychange', pause);
      audio.pause();
    };
  }, []);

  function onRecordingPlay(clip: HTMLAudioElement) {
    player.current?.pause();
    if (recording.current !== clip) recording.current?.pause();
    recording.current = clip;
  }

  function toggle(next: ExamTrack, restart = false) {
    const audio = player.current;
    if (!audio || busy) return;
    if (track?.src === next.src && !audio.paused && !restart) {
      audio.pause();
      return;
    }
    recording.current?.pause();
    if (track?.src !== next.src || audio.error || status === 'error') {
      audio.src = next.src;
      setTrack(next);
      setPosition(0);
    } else if (restart || audio.ended) {
      audio.currentTime = 0;
      setPosition(0);
      if (!audio.paused) return;
    }
    // Keep play() in the tap handler so Safari retains the user gesture.
    audio.defaultPlaybackRate = speed;
    audio.playbackRate = speed;
    audio.preservesPitch = true;
    setStatus('loading');
    void audio.play().catch((err) => {
      if (err.name !== 'AbortError' && audio.getAttribute('src') === next.src)
        setStatus('error');
    });
  }

  function changeSpeed(rate: number) {
    setSpeed(rate);
    if (player.current) {
      player.current.defaultPlaybackRate = rate;
      player.current.playbackRate = rate;
    }
  }

  function seek(seconds: number) {
    if (!player.current || player.current.readyState === 0) return;
    player.current.currentTime = seconds;
    setPosition(seconds);
  }

  return {
    player,
    onRecordingPlay,
    track,
    status,
    setStatus,
    position,
    setPosition,
    busy,
    setBusy,
    speed,
    changeSpeed,
    loop,
    setLoop,
    stop,
    toggle,
    seek,
  };
}

export const ExamPlayback = createContext<ReturnType<
  typeof usePlayback
> | null>(null);

// One media element per lesson keeps playback, speed and repeat in sync between
// the exercise and its transcript without downloading all the samples on load.
export function ExamAudioProvider({ children }: { children: ReactNode }) {
  const playback = usePlayback();
  const { player, setStatus, setPosition, loop } = playback;
  return (
    <ExamPlayback.Provider value={playback}>
      <audio
        ref={player}
        preload="none"
        loop={loop}
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
        onWaiting={(e) => {
          if (!e.currentTarget.paused) setStatus('loading');
        }}
        onPlaying={(e) => {
          if (!e.currentTarget.paused) setStatus('playing');
        }}
        onPause={(e) => {
          if (e.currentTarget.paused && !e.currentTarget.error)
            setStatus('paused');
        }}
        onEnded={(e) => {
          if (e.currentTarget.ended) {
            setPosition(0);
            setStatus('paused');
          }
        }}
        onError={(e) => {
          if (e.currentTarget.error) setStatus('error');
        }}
      />
      {children}
    </ExamPlayback.Provider>
  );
}

const button =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-2 text-sm font-semibold transition-colors disabled:opacity-50';
function time(seconds: number) {
  return (
    Math.floor(seconds / 60) +
    ':' +
    String(Math.floor(seconds % 60)).padStart(2, '0')
  );
}

export function ExamPlayer({ audio, zh }: { audio: ExamAudio; zh: boolean }) {
  const playback = useContext(ExamPlayback);
  if (!playback) return null;
  const {
    track,
    status,
    position,
    busy,
    speed,
    changeSpeed,
    loop,
    setLoop,
    toggle,
    seek,
  } = playback;
  const { question, sample } = audio;
  const current = sample && track?.src === sample.src ? sample : question;
  const active = track?.src === current.src;
  const elapsed = active ? Math.min(position, current.duration) : 0;
  const failed = active && status === 'error';

  function listen(item: ExamTrack, label: string) {
    const selected = item.src === current.src;
    const playing =
      active && selected && (status === 'loading' || status === 'playing');
    const Icon = playing ? (status === 'loading' ? LoaderCircle : Pause) : Play;
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => toggle(item)}
        aria-label={
          playing ? (zh ? '暂停' + label.slice(1) : 'Pause ' + label) : label
        }
        className={
          button +
          ' flex-1 ' +
          (selected
            ? 'bg-emerald-800 text-white shadow-sm hover:bg-emerald-900'
            : 'bg-white/80 text-emerald-950 ring-1 ring-emerald-900/10 hover:bg-white')
        }
      >
        <Icon
          size={16}
          aria-hidden
          className={
            playing && status === 'loading'
              ? 'motion-safe:animate-spin'
              : 'fill-current'
          }
        />
        {label}
      </button>
    );
  }

  return (
    <div
      role="group"
      aria-label={zh ? '英语音频' : 'English audio'}
      className="rounded-2xl bg-[#edf6ef] p-2 text-emerald-950 ring-1 ring-emerald-900/10 ring-inset sm:p-3"
    >
      <div className="flex gap-2">
        {listen(
          question,
          sample ? (zh ? '听问题' : 'Question') : zh ? '听原句' : 'Sentence'
        )}
        {sample && listen(sample, zh ? '听示范' : 'Sample')}
      </div>
      <div className="flex items-center gap-2 px-1 text-xs font-medium tabular-nums">
        <span>{time(elapsed)}</span>
        <input
          aria-label={zh ? '播放进度' : 'Playback position'}
          type="range"
          min={0}
          step={0.1}
          max={current.duration}
          value={elapsed}
          onChange={(e) => seek(e.currentTarget.valueAsNumber)}
          disabled={busy || !active || failed || status === 'loading'}
          className="h-11 w-full min-w-0 flex-1 cursor-pointer accent-emerald-800 disabled:cursor-default"
        />
        <span>{time(Math.round(current.duration))}</span>
      </div>
      <div className="flex items-center justify-between gap-1">
        <label className="relative flex min-h-11 min-w-[4.75rem] items-center justify-center gap-1 rounded-xl bg-white text-sm font-semibold shadow-sm">
          {speed}× <ChevronDown size={14} aria-hidden />
          <select
            aria-label={zh ? '播放速度' : 'Playback speed'}
            value={speed}
            onChange={(e) => changeSpeed(Number(e.target.value))}
            className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0 focus-visible:opacity-100"
          >
            {[0.5, 0.75, 1, 1.25, 1.5].map((rate) => (
              <option key={rate} value={rate}>
                {rate}×
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={button + ' hover:bg-emerald-900/10'}
          disabled={busy}
          onClick={() => toggle(current, true)}
        >
          <RotateCcw size={16} aria-hidden />
          {zh ? '重播' : 'Replay'}
        </button>
        <button
          type="button"
          className={
            button +
            ' hover:bg-emerald-900/10 aria-pressed:bg-emerald-800 aria-pressed:text-white aria-pressed:hover:bg-emerald-900'
          }
          aria-pressed={loop}
          onClick={() => setLoop(!loop)}
        >
          <Repeat1 size={17} aria-hidden />
          {zh ? '循环' : 'Loop'}
        </button>
      </div>
      {failed && (
        <p role="alert" className="p-2 text-sm text-red-800">
          {zh
            ? '音频加载失败，点播放按钮重试。'
            : 'Audio unavailable. Tap play to retry.'}
        </p>
      )}
    </div>
  );
}

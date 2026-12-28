'use client';

import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';

// Only one short example may play at a time.
let active: HTMLAudioElement | undefined;
export function stopPreview() {
  active?.pause();
  active = undefined;
}

export function PreviewAudio({
  src,
  zh,
  label,
  className,
  disabled,
  onStart,
}: {
  src: string;
  zh: boolean;
  label: string;
  className: string;
  disabled?: boolean;
  onStart?: () => void;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    const audio = ref.current!;
    const hide = () => {
      if (document.hidden) audio.pause();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      if (active === audio) stopPreview();
    };
  }, []);
  function toggle() {
    const player = ref.current!;
    if (!player.paused) {
      player.pause();
      return;
    }
    stopPreview();
    window.speechSynthesis?.cancel();
    setError(false);
    onStart?.();
    active = player;
    player.currentTime = 0;
    void player.play().catch((e) => {
      if (e.name !== 'AbortError') setError(true);
    });
  }
  return (
    <>
      <audio
        ref={ref}
        preload="none"
        src={src}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <button
        type="button"
        className={className}
        onClick={toggle}
        disabled={disabled}
        aria-pressed={playing}
      >
        {playing ? (
          <Square size={15} fill="currentColor" />
        ) : (
          <Volume2 size={17} />
        )}
        {error
          ? zh
            ? '重试播放'
            : 'Retry audio'
          : playing
            ? zh
              ? '停止试听'
              : 'Stop audio'
            : label}
      </button>
    </>
  );
}

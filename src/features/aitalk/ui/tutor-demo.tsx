'use client';

import { useEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';

import styles from './aitalk-landing.module.css';

const dialogue = [
  ['How can I help you?', 'Can I change my booking?'],
  ['What day works for you?', 'Could we do Friday?'],
  ['Is seven o’clock okay?', 'Perfect. See you then!'],
];

export function TutorDemo({ zh }: { zh: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [turn, setTurn] = useState(0);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    const player = video.current!;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pause = () => player.pause();
    if (!motion.matches) void player.play().catch(() => {});
    motion.addEventListener('change', pause);
    return () => motion.removeEventListener('change', pause);
  }, []);

  return (
    <figure
      className={styles.stage}
      aria-label={zh ? 'AI 外教对话演示' : 'AI tutor conversation demo'}
      data-playing={playing}
    >
      <div className={styles.portrait}>
        <video
          ref={video}
          muted
          playsInline
          preload="none"
          aria-hidden="true"
          poster="/imgs/aitalk/sonia-demo.jpg"
          src="/imgs/aitalk/sonia-demo.mp4"
          onPlaying={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setListening(e.currentTarget.currentTime >= 3)}
          onEnded={(e) => {
            setTurn((i) => (i + 1) % dialogue.length);
            setListening(false);
            void e.currentTarget.play().catch(() => {});
          }}
        />
        <button
          type="button"
          aria-label={
            playing
              ? zh
                ? '暂停演示'
                : 'Pause demo'
              : zh
                ? '播放演示'
                : 'Play demo'
          }
          onClick={() => {
            const player = video.current!;
            if (player.paused) void player.play().catch(() => {});
            else player.pause();
          }}
        >
          {playing ? (
            <Pause size={16} fill="currentColor" />
          ) : (
            <Play size={16} fill="currentColor" />
          )}
        </button>
      </div>
      <div className={styles.conversation} key={turn}>
        {dialogue[turn].map((line, i) => (
          <div
            className={styles.bubble}
            key={line}
            data-speaking={listening === (i === 1)}
          >
            <div>
              {i
                ? zh
                  ? '你'
                  : 'You'
                : zh
                  ? 'Sonia · AI 外教'
                  : 'Sonia · AI Tutor'}
              <span aria-hidden>
                <i />
                <i />
                <i />
                <i />
                <i />
              </span>
            </div>
            <p lang="en">{line}</p>
          </div>
        ))}
      </div>
    </figure>
  );
}

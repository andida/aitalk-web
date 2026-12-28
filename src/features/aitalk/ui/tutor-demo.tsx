'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Pause, Play } from 'lucide-react';

import styles from './aitalk-landing.module.css';
import { PreviewAudio, stopPreview } from './preview-audio';

export const demoTutors = [
  {
    id: 12,
    name: 'Sonia',
    scene: 'home',
    lines: [
      ['How can I help you?', 'Can I change my booking?'],
      ['What day works for you?', 'Could we do Friday?'],
      ['Is seven o’clock okay?', 'Perfect. See you then!'],
    ],
  },
  {
    id: 13,
    name: 'Ryan',
    scene: 'work',
    lines: [
      ['Can we move our meeting?', 'Sure. What day?'],
      ['Is Thursday good for you?', 'Thursday works for me.'],
      ['Shall we say eleven?', 'Yes, see you then!'],
    ],
  },
  {
    id: 18,
    name: 'Natasha',
    scene: 'partner',
    lines: [
      ['How was your weekend?', 'It was great!'],
      ['Where did you go?', 'I went to the market.'],
      ['What did you buy?', 'A few fresh tomatoes.'],
    ],
  },
] as const;

type Tutor = (typeof demoTutors)[number];
export function TutorDemo({
  zh,
  tutor,
  select,
  busy,
}: {
  zh: boolean;
  tutor: Tutor;
  select: (t: Tutor) => void;
  busy: boolean;
}) {
  const [paused, setPaused] = useState(true);
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setPaused(motion.matches);
    sync();
    motion.addEventListener('change', sync);
    return () => motion.removeEventListener('change', sync);
  }, []);
  return (
    <figure
      className={styles.stage}
      aria-label={zh ? 'AI 外教对话演示' : 'AI tutor conversation demo'}
    >
      <Conversation
        key={tutor.id}
        tutor={tutor}
        zh={zh}
        paused={paused}
        toggle={() => setPaused(!paused)}
        busy={busy}
      />
      <div
        className={styles.tutors}
        role="group"
        aria-label={zh ? '选择外教' : 'Choose a tutor'}
      >
        {demoTutors.map((t) => (
          <button
            type="button"
            key={t.id}
            aria-pressed={t === tutor}
            onClick={() => {
              if (t !== tutor) {
                stopPreview();
                select(t);
              }
            }}
          >
            <Image
              src={`/imgs/aitalk/tutor-${t.id}.webp`}
              width={34}
              height={34}
              alt=""
              unoptimized
            />
            {t.name}
          </button>
        ))}
      </div>
    </figure>
  );
}

function Conversation({
  zh,
  tutor,
  paused,
  toggle,
  busy,
}: {
  zh: boolean;
  tutor: Tutor;
  paused: boolean;
  toggle: () => void;
  busy: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [turn, setTurn] = useState(0);
  const [listening, setListening] = useState(false);
  const [preview, setPreview] = useState(0);
  const [inView, setInView] = useState(true);
  const frame = useRef<HTMLDivElement>(null);
  const playing = !paused && inView;
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) =>
      setInView(entry.isIntersecting)
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const player = video.current;
    if (!playing) {
      player?.pause();
      return;
    }
    if (player) void player.play().catch(() => {});
    const reply = setTimeout(() => setListening(true), 2850);
    const next = setTimeout(() => {
      setListening(false);
      setTurn((i) => (i + 1) % tutor.lines.length);
    }, 8000);
    return () => {
      clearTimeout(reply);
      clearTimeout(next);
    };
  }, [turn, playing, preview, tutor]);
  function listen() {
    setPreview((i) => i + 1);
    setListening(false);
    if (video.current) video.current.currentTime = 0;
  }
  return (
    <div className={styles.frame} ref={frame} data-playing={playing}>
      <div className={styles.portrait}>
        {tutor.id === 12 ? (
          <video
            ref={video}
            muted
            playsInline
            loop
            preload="none"
            aria-hidden="true"
            poster="/imgs/aitalk/sonia-demo.jpg"
            src="/imgs/aitalk/sonia-demo.mp4"
          />
        ) : (
          <Image
            alt=""
            src={`/imgs/aitalk/tutor-${tutor.id}.webp`}
            width={600}
            height={640}
            unoptimized
          />
        )}
        <button
          type="button"
          aria-label={
            paused
              ? zh
                ? '播放演示'
                : 'Play demo'
              : zh
                ? '暂停演示'
                : 'Pause demo'
          }
          onClick={toggle}
        >
          {paused ? (
            <Play size={16} fill="currentColor" />
          ) : (
            <Pause size={16} fill="currentColor" />
          )}
        </button>
      </div>
      <PreviewAudio
        key={turn}
        disabled={busy}
        src={`/audio/preview/${tutor.name.toLowerCase()}-${turn}.mp3`}
        className={styles.sample}
        zh={zh}
        label={zh ? '试听声音' : 'Hear voice'}
        onStart={listen}
      />
      <div className={styles.conversation} key={tutor.name + turn}>
        {tutor.lines[turn].map((line, i) => (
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
                : `${tutor.name} · ${zh ? 'AI 外教' : 'AI Tutor'}`}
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
    </div>
  );
}

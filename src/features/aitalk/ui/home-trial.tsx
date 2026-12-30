'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Check,
  Mic,
  RotateCcw,
  Shuffle,
} from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

import type { AitalkLandingCopy } from './aitalk-landing';
import styles from './aitalk-landing.module.css';
import { guestDrills } from './guest-drills';
import { GuestPractice } from './guest-practice';
import { stopPreview } from './preview-audio';
import { demoTutors, TutorDemo } from './tutor-demo';

const scenes = [
  {
    key: 'home',
    image: 2102,
    en: 'Dinner reservation',
    cn: '餐厅改订',
    topic: 'food',
  },
  {
    key: 'travel',
    image: 2204,
    en: 'Train tickets',
    cn: '火车购票',
    topic: 'travel',
  },
  {
    key: 'work',
    image: 3105,
    en: 'Work meeting',
    cn: '会议改期',
    topic: 'work',
  },
  {
    key: 'partner',
    image: 1401,
    en: 'Weekend chat',
    cn: '周末闲聊',
    topic: 'daily-life',
  },
] as const;

export function HomeTrial({
  zh,
  hero,
}: {
  zh: boolean;
  hero: AitalkLandingCopy['hero'];
}) {
  const [tutor, setTutor] = useState<(typeof demoTutors)[number]>(
    demoTutors[0]
  );
  const [scene, setScene] = useState<(typeof scenes)[number]['key']>('home');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);
  const [results, setResults] = useState<readonly boolean[] | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const current = scenes.find((s) => s.key === scene)!;
  const turns = guestDrills[scene];
  const title = zh ? current.cn : current.en;
  function reveal() {
    requestAnimationFrame(() => {
      card.current?.focus({ preventScroll: true });
      card.current?.scrollIntoView({ block: 'start' });
    });
  }
  function choose(key: typeof scene) {
    if (busy) return;
    started.current = true;
    setScene(key);
    setResults(null);
    reveal();
  }
  return (
    <>
      <section className="container pt-20 lg:pt-24">
        <div className={styles.hero}>
          <div className={styles.intro}>
            <h1>
              <Link className={styles.kicker} href="/ai-speaking-partner">
                <AudioLines size={20} aria-hidden />
                <span>
                  AITalk · <span>{hero.title}</span>
                </span>
              </Link>
              <span className={styles.headline}>
                {hero.headline} <em>{hero.accent}</em>
              </span>
            </h1>
            <p>{hero.description}</p>
          </div>
          <TutorDemo
            zh={zh}
            tutor={tutor}
            busy={busy}
            select={(t) => {
              setTutor(t);
              if (!started.current && !busy) setScene(t.scene);
            }}
          />
          <div className={styles.actions}>
            <a
              href="#try"
              className={styles.start}
              data-pvuv-event="trial_cta"
              data-pvuv-placement="hero"
            >
              <Mic size={20} aria-hidden />
              {hero.primaryCta}
              <ArrowRight size={18} aria-hidden />
            </a>
            <Link href="/free" className={styles.more}>
              {hero.secondaryCta}
              <ArrowUpRight size={17} aria-hidden />
            </Link>
            <small>{zh ? '免登录，打开就能练' : 'No sign-in required'}</small>
          </div>
        </div>
      </section>
      <section
        id="try"
        className={`container ${styles.trial}`}
        onClickCapture={stopPreview}
      >
        <div className={styles.pick}>
          <div className="mb-3 text-sm font-semibold text-teal-700 dark:text-teal-300">
            {hero.eyebrow}
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-balance lg:text-5xl">
            {zh ? '想练哪个场景？' : 'What will you practice?'}
          </h2>
          <p>
            {zh
              ? '选一个场景，听问题、录下回答，再对照例句。'
              : 'Choose a scene. Listen, record a reply and compare it with an example.'}
          </p>
          <div
            className={styles.scenes}
            role="group"
            aria-label={zh ? '切换练习场景' : 'Choose a practice scene'}
          >
            {scenes.map((s) => (
              <button
                key={s.key}
                type="button"
                disabled={busy}
                aria-current={scene === s.key ? 'true' : undefined}
                onClick={() => choose(s.key)}
              >
                <Image
                  src={`/imgs/aitalk/lessons/lesson-${s.image}.png`}
                  width={38}
                  height={38}
                  alt=""
                  unoptimized
                />
                {zh ? s.cn : s.en}
                {scene === s.key && <Check size={15} />}
              </button>
            ))}
          </div>
          <small>
            {zh
              ? '每组 3 题，切换场景会开始新一轮。'
              : '3 questions per scene. Switching starts a new round.'}
          </small>
        </div>
        <div
          className={styles.demo}
          ref={card}
          tabIndex={-1}
          aria-label={title}
          onClickCapture={() => {
            started.current = true;
          }}
        >
          {results === null ? (
            <GuestPractice
              key={scene}
              notes
              title={title}
              turns={turns}
              zh={zh}
              onRecordingChange={setBusy}
              onComplete={(answers) => {
                setResults(answers);
                reveal();
              }}
              scene={
                <Image
                  src={`/imgs/aitalk/lessons/lesson-${current.image}.png`}
                  alt=""
                  width={68}
                  height={68}
                  unoptimized
                />
              }
            />
          ) : (
            <section className={styles.result} aria-live="polite">
              <div>
                <div className={styles.ring}>
                  <Check size={30} />
                </div>
                <div>
                  <strong>{zh ? '完成练习！' : 'Practice complete!'}</strong>
                  <p>
                    {title} ·{' '}
                    {zh
                      ? `完成 ${turns.length} 题`
                      : `${turns.length} questions completed`}
                  </p>
                </div>
              </div>
              <h3>
                {zh ? '首次答对' : 'Correct on the first try'}{' '}
                <b>
                  {results.filter(Boolean).length} / {turns.length}
                </b>
              </h3>
              <div className={styles.resultsList}>
                {turns.map((t, i) => (
                  <p key={t.question}>
                    <span>0{i + 1}</span>
                    <b lang="en">{t.choices[t.correct]}</b>
                    {!results[i] && <small>{zh ? '再练一下' : 'Review'}</small>}
                  </p>
                ))}
              </div>
              <Link
                href={`/practice?mode=free&topicKey=${current.topic}&tutor=${tutor.id}`}
                prefetch={false}
                className={styles.continue}
                data-pvuv-event="trial_continue"
                data-pvuv-scene={scene}
              >
                <Image
                  src={`/imgs/aitalk/tutor-${tutor.id}.webp`}
                  alt=""
                  width={32}
                  height={32}
                  unoptimized
                />
                {zh
                  ? `和 ${tutor.name} 继续对话`
                  : `Continue with ${tutor.name}`}
                <ArrowRight size={18} />
              </Link>
              <p>
                {zh
                  ? '登录后，AI 外教会根据你说的话给出反馈。'
                  : 'Sign in for AI feedback on your own words.'}
              </p>
              <div className={styles.replay}>
                <button
                  type="button"
                  onClick={() =>
                    choose(
                      scenes[(scenes.indexOf(current) + 1) % scenes.length].key
                    )
                  }
                >
                  <Shuffle size={16} />
                  {zh ? '换个场景' : 'Next scene'}
                </button>
                <button type="button" onClick={() => choose(scene)}>
                  <RotateCcw size={16} />
                  {zh ? '再练一次' : 'Practice again'}
                </button>
              </div>
            </section>
          )}
        </div>
      </section>
    </>
  );
}

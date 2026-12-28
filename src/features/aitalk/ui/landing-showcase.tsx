'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookmarkCheck,
  Check,
  ChevronLeft,
  Ellipsis,
  Mic,
  Plane,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

import type { FREE_TALK_TOPICS } from '../lib/free-talk-topics';
import styles from './landing-showcase.module.css';
import { PreviewAudio } from './preview-audio';

type Props = { zh: boolean };
const tutors = [
  [12, 'Sonia', 'UK', '英国', 'travel', 'Travel', '旅行英语'],
  [11, 'Davis', 'US', '美国', 'work', 'Work', '职场英语'],
  [
    18,
    'Natasha',
    'Australia',
    '澳大利亚',
    'daily-life',
    'Daily life',
    '日常生活',
  ],
  [17, 'Liam', 'Canada', '加拿大', 'food', 'Food', '美食餐饮'],
  [7, 'Jenny', 'US', '美国', 'hobbies', 'Hobbies', '兴趣爱好'],
  [13, 'Ryan', 'UK', '英国', 'study', 'Study', '校园学习'],
] as const satisfies readonly (readonly [
  number,
  string,
  string,
  string,
  (typeof FREE_TALK_TOPICS)[number]['key'],
  string,
  string,
])[];
function Portrait({ id }: { id: number }) {
  return (
    <Image
      src={`/imgs/aitalk/tutor-${id}.webp`}
      width={600}
      height={640}
      alt=""
      unoptimized
    />
  );
}

export function TutorGallery({ zh }: Props) {
  const row = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  useEffect(() => {
    const el = row.current!;
    const update = () =>
      setEdges({
        start: el.scrollLeft < 2,
        end: el.scrollWidth - el.clientWidth - el.scrollLeft < 2,
      });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener('scroll', update);
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', update);
    };
  }, []);
  function move(direction: number) {
    const el = row.current!;
    const [a, b] = el.children;
    el.scrollBy({
      left:
        direction *
        (b.getBoundingClientRect().left - a.getBoundingClientRect().left),
    });
  }
  return (
    <section id="tutors" className={`container ${styles.gallery}`}>
      <div className={styles.heading}>
        <div>
          <h2>{zh ? '认识你的 AI 外教' : 'Meet your AI tutors'}</h2>
          <p>
            {zh
              ? '选一位外教，登录后从感兴趣的话题聊起。'
              : 'Choose a tutor and sign in to start a conversation.'}
          </p>
        </div>
        <div className={styles.arrows}>
          <button
            type="button"
            disabled={edges.start}
            onClick={() => move(-1)}
            aria-label={zh ? '上一位外教' : 'Previous tutor'}
          >
            <ArrowLeft />
          </button>
          <button
            type="button"
            disabled={edges.end}
            onClick={() => move(1)}
            aria-label={zh ? '下一位外教' : 'Next tutor'}
          >
            <ArrowRight />
          </button>
        </div>
      </div>
      <div className={styles.row} ref={row}>
        {tutors.map(([id, name, country, region, topic, en, cn]) => (
          <Link
            prefetch={false}
            key={id}
            href={`/practice?mode=free&topicKey=${topic}&tutor=${id}`}
            className={styles.tutor}
          >
            <Portrait id={id} />
            <div>
              <h3>{name}</h3>
              <span>
                {zh ? region : country} · {zh ? cn : en}
              </span>
            </div>
            <ArrowUpRight aria-hidden />
          </Link>
        ))}
      </div>
    </section>
  );
}

const examples = [
  {
    title: ['Travel', '旅行'],
    before: 'I ',
    wrong: 'have been',
    right: 'went',
    after: ' to London last year.',
    why: [
      '“Last year” is a finished time. Use the simple past, “went”. Without a date, you can say “I’ve been to London.”',
      '去年是已经结束的时间，用一般过去时 went。如果只说曾经去过，可以说 I’ve been to London.',
    ],
    pattern: 'I went to … last year.',
    again: 'I went to Rome last year.',
  },
  {
    title: ['Work', '工作'],
    before: 'Can we meet ',
    wrong: 'in',
    right: 'on',
    after: ' Monday at ten?',
    why: [
      'Use “on” for a day and “at” for a time. Try moving the meeting to Tuesday at two.',
      '星期几前用 on，具体时间前用 at。试着把会议改到周二下午两点。',
    ],
    pattern: 'Can we meet on … at …?',
    again: 'Can we meet on Tuesday at two?',
  },
  {
    title: ['Dining', '餐厅'],
    before: 'Could we move our booking ',
    wrong: 'at',
    right: 'to',
    after: ' Friday?',
    why: [
      'Use “move … to” for a new date. Use “at” for the time of your reservation, as in “at seven”.',
      '改到另一天用 move … to。说具体时间用 at，比如 at seven。',
    ],
    pattern: 'Could we move … to …?',
    again: 'Could we move dinner to Saturday?',
  },
];
function Comparison({
  example,
  zh,
}: Props & { example: (typeof examples)[number] }) {
  const { before, wrong, right, after } = example;
  return (
    <div className={styles.comparison}>
      <div>
        <span>
          <X />
          {zh ? '你的原句' : 'You said'}
        </span>
        <p lang="en">
          {before}
          <del>{wrong}</del>
          {after}
        </p>
      </div>
      <div>
        <span>
          <Check />
          {zh ? '建议这样说' : 'Try saying'}
        </span>
        <p lang="en">
          {before}
          <mark>{right}</mark>
          {after}
        </p>
      </div>
    </div>
  );
}

const steps = [
  [
    'Choose a tutor',
    '选择外教',
    'Pick a topic you’d like to talk about. Here, Sonia is asking about a recent trip.',
    '选一个想聊的话题。这次和 Sonia 聊聊上一次旅行。',
  ],
  [
    'Say it out loud',
    '开口对话',
    'Answer in your own words. A short sentence is enough to keep the conversation going.',
    '用自己的话回答。先从一个短句开始，接着往下聊。',
  ],
  [
    'See what changed',
    '看懂纠错',
    'Compare your sentence with the suggestion. Notice how “last year” changes the verb.',
    '对照原句和建议，看看 last year 为什么会影响动词的时态。',
  ],
  [
    'Try it again',
    '换个场景复习',
    'Keep the sentence pattern and change the destination. Where else did you go?',
    '保留句型，换个目的地再说一遍。你还去了哪里？',
  ],
];

function Phone({ step, zh }: Props & { step: number }) {
  const travel = examples[0];
  return (
    <div
      className={styles.stage}
      data-step={step}
      role="img"
      aria-label={
        zh
          ? '旅行对话界面示例：' + steps[step][1]
          : 'Travel conversation preview: ' + steps[step][0]
      }
    >
      <Image
        key={step}
        className={styles.prop}
        src={`/imgs/aitalk/lessons/lesson-${[2202, 4402, 2305, 3405][step]}.png`}
        alt=""
        width={110}
        height={110}
        unoptimized
      />
      <div className={styles.device}>
        <div className={styles.bar}>
          <ChevronLeft />
          {steps[step][zh ? 1 : 0]}
          <Ellipsis />
        </div>
        <div key={step} className={styles.screen}>
          {step === 0 ? (
            <>
              <div className={styles.profile}>
                <Portrait id={12} />
                <strong>Sonia</strong>
              </div>
              <div className={styles.topic}>
                <Plane />
                {zh ? '旅行英语' : 'Travel English'}
                <Check />
              </div>
              <div className={styles.call}>
                <Mic /> {zh ? '开始对话' : 'Start speaking'}
              </div>
            </>
          ) : (
            <>
              <div className={styles.person}>
                <Portrait id={12} />
                <b>Sonia</b>
                <span>AI Tutor</span>
              </div>
              {step === 1 && (
                <>
                  <p className={styles.question} lang="en">
                    Where did you go last year?
                  </p>
                  <p className={styles.answer} lang="en">
                    {travel.before}
                    {travel.wrong}
                    {travel.after}
                  </p>
                  <div className={styles.record}>
                    <Mic />
                  </div>
                </>
              )}
              {step === 2 && (
                <>
                  <Comparison example={travel} zh={zh} />
                  <p className={styles.hint}>
                    {zh
                      ? '去年发生的事，用一般过去时。'
                      : 'Use the simple past with “last year”.'}
                  </p>
                </>
              )}
              {step === 3 && (
                <>
                  <div className={styles.phrase}>
                    <BookmarkCheck />
                    {zh ? '复习句型' : 'Review phrase'}
                    <strong lang="en">{travel.pattern}</strong>
                  </div>
                  <p className={styles.question} lang="en">
                    {travel.again}
                  </p>
                  <div className={styles.record}>
                    <Volume2 />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export function PracticeTour({ zh, title }: Props & { title: string }) {
  const [step, setStep] = useState(0);
  const section = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    const el = section.current!;
    const desktop = matchMedia('(min-width: 960px) and (min-height: 680px)');
    let frame = 0;
    function update() {
      frame = 0;
      if (!desktop.matches) return;
      const { top, height } = el.getBoundingClientRect();
      const progress =
        (88 - top) / (height - el.firstElementChild!.clientHeight);
      setStep(
        Math.max(
          0,
          Math.min(steps.length - 1, Math.floor(progress * steps.length))
        )
      );
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    update();
    window.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      cancelAnimationFrame(frame);
    };
  }, []);
  function select(i: number) {
    const el = section.current!;
    const distance = el.offsetHeight - el.firstElementChild!.clientHeight;
    if (distance > 1) {
      window.scrollBy({
        top:
          el.getBoundingClientRect().top -
          88 +
          (distance * (i + 0.5)) / steps.length,
        behavior: 'instant',
      });
    }
    setStep(i);
  }
  return (
    <section id="features" className={styles.tour}>
      <div className="container" ref={section}>
        <div className={styles.sticky} id="practice">
          <div className={styles.steps}>
            <h2>{title}</h2>
            <div className={styles.selector}>
              {steps.map((item, i) => (
                <button
                  key={item[0]}
                  type="button"
                  aria-label={item[zh ? 1 : 0]}
                  aria-pressed={step === i}
                  onClick={() => select(i)}
                >
                  <span>0{i + 1}</span>
                  <strong>{item[zh ? 1 : 0]}</strong>
                  {step === i && <small>{item[zh ? 3 : 2]}</small>}
                </button>
              ))}
            </div>
          </div>
          <div
            className={styles.swipe}
            onTouchStart={(e) => {
              const point = e.touches[0];
              touch.current =
                e.touches.length === 1
                  ? { x: point.clientX, y: point.clientY }
                  : null;
            }}
            onTouchEnd={(e) => {
              if (touch.current === null) return;
              const dx = touch.current.x - e.changedTouches[0].clientX;
              const dy = touch.current.y - e.changedTouches[0].clientY;
              if (Math.abs(dx) > Math.max(45, Math.abs(dy)))
                select(
                  Math.min(steps.length - 1, Math.max(0, step + Math.sign(dx)))
                );
              touch.current = null;
            }}
          >
            <Phone step={step} zh={zh} />
          </div>
          <div className={styles.caption} aria-live="polite">
            <h3>{steps[step][zh ? 1 : 0]}</h3>
            <p>{steps[step][zh ? 3 : 2]}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FeedbackExamples({ zh }: Props) {
  const [index, setIndex] = useState(0);
  const ex = examples[index];
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target = sheet.current!;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          target.setAttribute('data-revealed', '');
          observer.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);
  return (
    <section className={`container ${styles.feedback}`} id="feedback">
      <div className={styles.feedbackPanel}>
        <div>
          <span className={styles.label}>
            <Sparkles size={18} />
            {zh ? 'AI 纠错示例' : 'AI feedback examples'}
          </span>
          <h2>
            {zh
              ? '看懂错在哪，\n下次换你说。'
              : 'One correction.\nA new sentence.'}
          </h2>
          <p>
            {zh
              ? '选一个场景，对照修改前后的句子，再用同一个句型举个新例子。'
              : 'Pick a situation. See what changed, learn why, then try the same pattern in a new sentence.'}
          </p>
          <div className={styles.tabs}>
            {examples.map((example, i) => (
              <button
                type="button"
                key={example.pattern}
                aria-pressed={index === i}
                onClick={() => setIndex(i)}
              >
                {example.title[zh ? 1 : 0]}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.sheet} ref={sheet} aria-live="polite">
          <Comparison key={ex.pattern} example={ex} zh={zh} />
          <PreviewAudio
            key={ex.title[0]}
            className={styles.hear}
            src={`/audio/preview/correction-${index}.mp3`}
            zh={zh}
            label={zh ? '听正确表达' : 'Hear the correction'}
          />
          <p>{ex.why[zh ? 1 : 0]}</p>
          <details key={index}>
            <summary>
              {zh ? '换个场景再说一次' : 'Try another sentence'}
            </summary>
            <p lang="en">{ex.again}</p>
          </details>
        </div>
      </div>
    </section>
  );
}

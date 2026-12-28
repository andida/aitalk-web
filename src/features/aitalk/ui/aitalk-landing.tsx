import Image from 'next/image';
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  Bookmark,
  BookOpenCheck,
  Brain,
  CalendarCheck,
  ChevronLeft,
  Ellipsis,
  Headphones,
  Languages,
  MessageCircle,
  Mic,
  Volume2,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

import styles from './aitalk-landing.module.css';
import { guestDrills } from './guest-drills';
import { GuestPractice } from './guest-practice';
import { PracticeNotes } from './practice-notes';

export type AitalkLandingCopy = {
  hero: {
    eyebrow: string;
    title: string;
    description: string;
    primaryCta: string;
    secondaryCta: string;
  };
  stats: { value: string; label: string }[];
  features: {
    title: string;
    cards: { title: string; text: string }[];
  };
  workflow: {
    title: string;
    description: string;
    items: { title: string; text: string }[];
  };
  cta: {
    title: string;
    primaryCta: string;
    secondaryCta: string;
  };
};

const featureIcons: LucideIcon[] = [Mic, Brain, BookOpenCheck, Headphones];

const workflowIcons: LucideIcon[] = [Languages, Volume2, CalendarCheck];

function FeatureIcon({ icons, index }: { icons: LucideIcon[]; index: number }) {
  const Icon = icons[index % icons.length];
  return <Icon className="size-5" />;
}

export function AitalkLanding({
  copy,
  zh,
}: {
  copy: AitalkLandingCopy;
  zh: boolean;
}) {
  return (
    <main className="min-h-screen bg-[#f5f9f8] text-[#102e2c] antialiased dark:bg-zinc-950 dark:text-white">
      <section className={styles.hero}>
        <div className="container grid items-center gap-6 pt-24 pb-12 sm:gap-10 sm:pt-36 lg:grid-cols-[1fr_0.94fr] lg:gap-[5%] lg:pt-40 lg:pb-20 xl:pt-44 xl:pb-24">
          <div className="mx-auto w-full max-w-xl text-center lg:mx-0 lg:text-left">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-teal-800 dark:text-teal-200">
              <AudioLines className="size-5" aria-hidden />
              {copy.hero.eyebrow}
            </div>
            <h1 className={styles.headline} lang={zh ? 'zh' : 'en'}>
              {copy.hero.title}
            </h1>
            <p className="mx-auto mt-5 max-w-[29rem] text-base leading-relaxed text-pretty text-[#526665] sm:mt-7 sm:text-lg lg:mx-0 dark:text-zinc-300">
              {copy.hero.description}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2 text-sm sm:mt-8 sm:gap-3 sm:text-base lg:justify-start">
              <a
                href="#try"
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-teal-800 px-3.5 font-semibold text-white shadow-lg shadow-teal-900/15 transition hover:bg-teal-900 sm:min-h-13 sm:px-7 dark:bg-teal-300 dark:text-teal-950 dark:hover:bg-teal-200"
              >
                {copy.hero.primaryCta}
                <ArrowRight className="size-4" />
              </a>
              <Link
                href="/free"
                className="inline-flex min-h-12 items-center justify-center rounded-full border border-teal-900/15 bg-white/75 px-3.5 font-semibold transition hover:border-teal-700 sm:min-h-13 sm:px-6 dark:border-white/20 dark:bg-white/10"
              >
                {copy.hero.secondaryCta}
              </Link>
            </div>
            <Link
              href="/ai-speaking-partner"
              className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-teal-800 underline-offset-4 hover:underline dark:text-teal-300"
            >
              {zh
                ? '找 AI 英语语伴练习日常对话'
                : 'Practice with an AI speaking partner'}
              <ArrowUpRight className="size-4" />
            </Link>
          </div>
          <div className={styles.demo}>
            <GuestPractice
              title={zh ? '更改餐厅预订' : 'Dinner reservation'}
              turns={guestDrills.home}
              zh={zh}
              scene={
                <Image
                  src="/imgs/aitalk/lessons/lesson-2102.png"
                  alt=""
                  width={68}
                  height={68}
                  unoptimized
                />
              }
            />
          </div>
        </div>
      </section>

      <section className="border-y border-teal-900/10 bg-white py-9 dark:border-white/10 dark:bg-zinc-900/40">
        <div className="container grid gap-6 md:grid-cols-3">
          {copy.stats.map((stat, i) => (
            <div
              key={stat.label}
              className="flex items-center gap-4 border-teal-900/10 md:border-l md:pl-5 md:first:border-0 md:first:pl-0 xl:pl-10 dark:border-white/10"
            >
              <Image
                src={`/imgs/aitalk/lessons/lesson-${[1201, 5304, 1202][i]}.png`}
                alt=""
                width={58}
                height={58}
                className="size-12 shrink-0 xl:size-15"
                unoptimized
              />
              <div>
                <div className="text-2xl font-bold tracking-tight">
                  {stat.value}
                </div>
                <div className="mt-1 max-w-64 text-sm leading-5 text-zinc-600 dark:text-zinc-400">
                  {stat.label}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="py-20 md:py-28">
        <div className="container">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl dark:text-white">
              {copy.features.title}
            </h2>
          </div>

          <div className="mt-12 grid gap-4 lg:grid-cols-6">
            <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm shadow-zinc-900/5 lg:col-span-3 lg:row-span-3 lg:flex lg:flex-col dark:border-white/10 dark:bg-zinc-900">
              <PhonePreview zh={zh} />
              <div className="p-6">
                <div className="flex size-11 items-center justify-center rounded-2xl bg-teal-700 text-white">
                  <MessageCircle className="size-5" />
                </div>
                <h3 className="mt-5 text-2xl font-semibold text-zinc-950 dark:text-white">
                  {copy.features.cards[0]?.title}
                </h3>
                <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                  {copy.features.cards[0]?.text}
                </p>
              </div>
            </div>

            {copy.features.cards.slice(1).map((card, index) => (
              <div
                key={card.title}
                className={
                  index === 1
                    ? 'rounded-2xl bg-teal-950 p-6 text-white shadow-xl shadow-zinc-900/15 lg:col-span-3 dark:bg-white dark:text-zinc-950'
                    : 'rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-950 shadow-sm shadow-zinc-900/5 lg:col-span-3 dark:border-white/10 dark:bg-zinc-900 dark:text-white'
                }
              >
                <div
                  className={
                    index === 1
                      ? 'flex size-11 items-center justify-center rounded-2xl bg-emerald-400 text-zinc-950'
                      : 'flex size-11 items-center justify-center rounded-2xl bg-teal-700 text-white'
                  }
                >
                  <FeatureIcon icons={featureIcons} index={index + 1} />
                </div>
                <h3 className="mt-5 text-xl font-semibold">{card.title}</h3>
                <p
                  className={
                    index === 1
                      ? 'mt-3 max-w-xl text-sm leading-6 text-zinc-300 dark:text-zinc-600'
                      : 'mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300'
                  }
                >
                  {card.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section
        id="practice"
        className="border-y border-zinc-200 bg-white py-20 md:py-28 dark:border-white/10 dark:bg-zinc-900/40"
      >
        <div className="container grid gap-10 lg:grid-cols-[0.44fr_0.56fr] lg:items-center">
          <div className="space-y-8">
            <h2 className="text-3xl font-bold tracking-tight md:text-5xl dark:text-white">
              {copy.workflow.title}
            </h2>
            <p className="mt-5 text-base leading-7 text-zinc-600 dark:text-zinc-300">
              {copy.workflow.description}
            </p>
            <PhonePreview zh={zh} review />
          </div>

          <div className="grid gap-4">
            {copy.workflow.items.map((item, index) => (
              <div
                key={item.title}
                className="grid gap-4 rounded-2xl border border-zinc-200 bg-[#f5f9f8] p-5 sm:grid-cols-[auto_1fr] dark:border-white/10 dark:bg-zinc-950"
              >
                <div className="flex size-12 items-center justify-center rounded-2xl bg-teal-700 text-white">
                  <FeatureIcon icons={workflowIcons} index={index} />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-zinc-950 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                    {item.text}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
      <PracticeNotes zh={zh} />
      <section className="border-t border-zinc-200 bg-white py-16 dark:border-white/10 dark:bg-zinc-900/40">
        <div className="container">
          <div className="rounded-2xl bg-teal-950 p-8 text-white shadow-2xl shadow-zinc-900/20 md:p-10 dark:bg-white dark:text-zinc-950">
            <div className="grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <h2 className="max-w-2xl text-3xl font-semibold md:text-5xl">
                  {copy.cta.title}
                </h2>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/login"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-emerald-400 px-6 text-sm font-semibold whitespace-nowrap text-zinc-950 transition hover:-translate-y-0.5 hover:bg-emerald-300 active:translate-y-0"
                >
                  {copy.cta.primaryCta}
                  <ArrowRight className="size-4" />
                </Link>
                <Link
                  href="/ai-speaking-partner"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-white/20 px-4 text-center text-sm font-semibold text-white transition hover:-translate-y-0.5 hover:bg-white/10 active:translate-y-0 dark:border-zinc-300 dark:text-zinc-950 dark:hover:bg-zinc-100"
                >
                  {copy.cta.secondaryCta}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function PhonePreview({
  zh,
  review = false,
}: {
  zh: boolean;
  review?: boolean;
}) {
  const title = review
    ? zh
      ? '收藏的表达'
      : 'Saved phrases'
    : zh
      ? '口语练习'
      : 'Speaking practice';

  return (
    <div
      className={styles.preview}
      data-review={review}
      role="img"
      aria-label={
        review
          ? zh
            ? '收藏并复习表达 Would it be possible to…'
            : 'Review a saved phrase: Would it be possible to…'
          : zh
            ? '英语口语对话示例，询问能否改到周五。'
            : 'Practice asking to move a reservation to Friday.'
      }
    >
      <div className={styles.art}>
        <div className={styles.phone}>
          <div className={styles.bar}>
            <ChevronLeft />
            {title}
            <Ellipsis />
          </div>
          {review ? (
            <div className={styles.flashcard}>
              <Bookmark fill="currentColor" />
              <strong lang="en">
                Would it be
                <br />
                possible to…
              </strong>
              <span>{zh ? '礼貌地提出请求' : 'Making a polite request'}</span>
            </div>
          ) : (
            <>
              <div className={styles.prompt} lang="en">
                Is Thursday still good for you?
              </div>
              <div className={styles.reply} lang="en">
                Could we move it to Friday instead?
              </div>
            </>
          )}
        </div>
        <Image
          src={
            review
              ? '/imgs/aitalk/lessons/lesson-3405.png'
              : '/imgs/aitalk/lessons/lesson-4402.png'
          }
          alt=""
          width={120}
          height={120}
          unoptimized
          className={styles.prop}
        />
        <div className={styles.audio}>
          {review ? <Volume2 /> : <Mic />}
          {review ? (
            <span lang="en">
              Would it be possible to
              <br />
              check out later?
            </span>
          ) : (
            <>
              <div className={styles.wave}>
                {[
                  6, 11, 18, 9, 22, 30, 14, 8, 13, 26, 18, 11, 7, 16, 22, 12, 6,
                ].map((height, i) => (
                  <i key={i} style={{ height: height + '%' }} />
                ))}
              </div>
              0:04
            </>
          )}
        </div>
      </div>
    </div>
  );
}

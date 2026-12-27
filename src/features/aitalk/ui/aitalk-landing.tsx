import Image from 'next/image';
import {
  ArrowRight,
  BookOpenCheck,
  Brain,
  CalendarCheck,
  Headphones,
  Languages,
  MessageCircle,
  Mic,
  Volume2,
  type LucideIcon,
} from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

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

const landingImages = {
  speaking: '/imgs/aitalk/speaking.png',
  tools: '/imgs/aitalk/tools.png',
};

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
    <main className="min-h-screen bg-[#f7f8f4] text-zinc-950 antialiased dark:bg-zinc-950 dark:text-white">
      <section className="relative overflow-hidden border-b border-zinc-200 pt-20 lg:pt-20 dark:border-white/10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_16%,rgba(16,185,129,0.16),transparent_32%),linear-gradient(to_right,rgba(24,24,27,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(24,24,27,0.04)_1px,transparent_1px)] bg-[size:auto,48px_48px,48px_48px] dark:bg-[radial-gradient(circle_at_18%_16%,rgba(52,211,153,0.12),transparent_32%),linear-gradient(to_right,rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.045)_1px,transparent_1px)]" />
        <div className="relative container grid gap-8 py-8 lg:min-h-[calc(100dvh-6rem)] lg:grid-cols-[0.88fr_1.12fr] lg:items-center lg:py-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-900 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-100">
              {copy.hero.eyebrow}
            </div>
            <h1 className="mt-5 text-4xl leading-[1.04] font-semibold text-balance text-zinc-950 sm:max-w-[16ch] sm:text-5xl lg:text-6xl dark:text-white">
              <span className="block text-emerald-800 dark:text-emerald-300">
                AITalk
              </span>{' '}
              {copy.hero.title}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-zinc-600 sm:text-lg dark:text-zinc-300">
              {copy.hero.description}
            </p>
            <div className="mt-6 grid gap-3 sm:mt-8 sm:flex sm:flex-wrap">
              <a
                href="#try"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-zinc-950 px-6 text-sm font-semibold whitespace-nowrap text-white shadow-lg shadow-zinc-900/15 transition hover:-translate-y-0.5 hover:bg-zinc-800 active:translate-y-0 dark:bg-white dark:text-zinc-950 dark:hover:bg-zinc-200"
              >
                {copy.hero.primaryCta}
                <ArrowRight className="size-4" />
              </a>
              <Link
                href="/free"
                className="inline-flex h-12 items-center justify-center rounded-full border border-zinc-300 bg-white px-6 text-sm font-semibold whitespace-nowrap text-zinc-950 transition hover:-translate-y-0.5 hover:bg-zinc-50 active:translate-y-0 dark:border-white/15 dark:bg-zinc-900 dark:text-white dark:hover:bg-zinc-800"
              >
                {copy.hero.secondaryCta}
              </Link>
            </div>
            <Link
              href="/ai-speaking-partner"
              className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-800 underline underline-offset-4 dark:text-emerald-300"
            >
              {zh
                ? '找 AI 英语语伴练习日常对话'
                : 'Practice with an AI speaking partner'}
              <ArrowRight className="size-4" />
            </Link>
          </div>

          <GuestPractice
            title={
              zh ? '餐厅改订 · 免登录试练' : 'Dinner reservation · No sign-in'
            }
            turns={guestDrills.home}
            zh={zh}
          />
        </div>
      </section>

      <section className="border-b border-zinc-200 bg-white py-7 dark:border-white/10 dark:bg-zinc-900/40">
        <div className="container grid gap-4 sm:grid-cols-3">
          {copy.stats.map((stat) => (
            <div
              key={stat.label}
              className="border-zinc-200 px-4 py-2 sm:border-l sm:first:border-l-0 dark:border-white/10"
            >
              <div className="text-3xl font-semibold text-zinc-950 dark:text-white">
                {stat.value}
              </div>
              <div className="mt-2 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="features" className="py-20 md:py-28">
        <div className="container">
          <div className="max-w-2xl">
            <h2 className="text-3xl font-semibold text-zinc-950 md:text-5xl dark:text-white">
              {copy.features.title}
            </h2>
          </div>

          <div className="mt-12 grid gap-4 lg:grid-cols-6">
            <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm shadow-zinc-900/5 lg:col-span-3 lg:row-span-2 dark:border-white/10 dark:bg-zinc-900">
              <div className="relative min-h-[260px] bg-[#eaf4e8] sm:min-h-[340px] dark:bg-zinc-950">
                <Image
                  src={landingImages.speaking}
                  alt={copy.features.cards[0]?.title ?? copy.features.title}
                  fill
                  sizes="(min-width: 1024px) 50vw, 92vw"
                  className="object-contain p-6"
                />
              </div>
              <div className="p-6">
                <div className="flex size-11 items-center justify-center rounded-lg bg-emerald-600 text-white">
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
                    ? 'rounded-lg bg-zinc-950 p-6 text-white shadow-xl shadow-zinc-900/15 lg:col-span-3 dark:bg-white dark:text-zinc-950'
                    : 'rounded-lg border border-zinc-200 bg-white p-6 text-zinc-950 shadow-sm shadow-zinc-900/5 lg:col-span-3 dark:border-white/10 dark:bg-zinc-900 dark:text-white'
                }
              >
                <div
                  className={
                    index === 1
                      ? 'flex size-11 items-center justify-center rounded-lg bg-emerald-400 text-zinc-950'
                      : 'flex size-11 items-center justify-center rounded-lg bg-emerald-600 text-white'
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
            <h2 className="text-3xl font-semibold text-zinc-950 md:text-5xl dark:text-white">
              {copy.workflow.title}
            </h2>
            <p className="mt-5 text-base leading-7 text-zinc-600 dark:text-zinc-300">
              {copy.workflow.description}
            </p>
            <div className="relative min-h-[300px] overflow-hidden rounded-lg bg-[#edf6ea] dark:bg-zinc-950">
              <Image
                src={landingImages.tools}
                alt={copy.workflow.title}
                fill
                sizes="(min-width: 1024px) 42vw, 92vw"
                className="object-contain p-6"
              />
            </div>
          </div>

          <div className="grid gap-4">
            {copy.workflow.items.map((item, index) => (
              <div
                key={item.title}
                className="grid gap-4 rounded-lg border border-zinc-200 bg-[#f7f8f4] p-5 sm:grid-cols-[auto_1fr] dark:border-white/10 dark:bg-zinc-950"
              >
                <div className="flex size-12 items-center justify-center rounded-lg bg-emerald-600 text-white">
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
          <div className="rounded-lg bg-zinc-950 p-8 text-white shadow-2xl shadow-zinc-900/20 md:p-10 dark:bg-white dark:text-zinc-950">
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

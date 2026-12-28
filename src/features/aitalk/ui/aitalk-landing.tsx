import Image from 'next/image';
import { ArrowRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

import { AppDownload } from './app-download';
import { HomeTrial } from './home-trial';
import {
  FeedbackExamples,
  PracticeTour,
  TutorGallery,
} from './landing-showcase';
import { PracticeNotes } from './practice-notes';

export type AitalkLandingCopy = {
  hero: {
    eyebrow: string;
    headline: string;
    accent: string;
    title: string;
    description: string;
    primaryCta: string;
    secondaryCta: string;
  };
  stats: { value: string; label: string }[];
  features: { title: string };
  cta: {
    title: string;
    primaryCta: string;
    secondaryCta: string;
  };
};

export function AitalkLanding({
  copy,
  zh,
}: {
  copy: AitalkLandingCopy;
  zh: boolean;
}) {
  return (
    <main className="min-h-screen bg-[#f5f9f8] text-[#102e2c] antialiased dark:bg-zinc-950 dark:text-white">
      <HomeTrial zh={zh} hero={copy.hero} />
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

      <TutorGallery zh={zh} />
      <PracticeTour zh={zh} title={copy.features.title} />
      <FeedbackExamples zh={zh} />
      <AppDownload zh={zh} />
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

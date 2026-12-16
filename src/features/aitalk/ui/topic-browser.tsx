'use client';

import {
  ArrowUpRight,
  BookOpen,
  BriefcaseBusiness,
  Compass,
  CookingPot,
  MessagesSquare,
  Search,
} from 'lucide-react';
import { useLocale } from 'next-intl';

import { Link } from '@/core/i18n/navigation';

import type { TopicCardData } from '../lib/topic-cards';
import { useTabValue } from './tab-memory';
import { TutorLink } from './tutor-preference';

const art = {
  food: [CookingPot, 'bg-orange-100 text-orange-800'],
  travel: [Compass, 'bg-sky-100 text-sky-800'],
  work: [BriefcaseBusiness, 'bg-violet-100 text-violet-800'],
  hobbies: [BookOpen, 'bg-rose-100 text-rose-800'],
  daily: [MessagesSquare, 'bg-emerald-100 text-emerald-800'],
} as const;

export function TopicCard({
  topic,
  level,
}: {
  topic: TopicCardData;
  level: number;
}) {
  const zh = useLocale() === 'zh';
  const [Icon, color] = art[topic.group as keyof typeof art] || art.daily;
  return (
    <Link
      prefetch={false}
      href={'/practice?topic=' + topic.id}
      className="group flex min-w-0 items-start gap-3 rounded-2xl border border-emerald-950/10 bg-white p-4 transition-colors hover:border-emerald-500 dark:border-white/10 dark:bg-white/5"
    >
      <span
        className={
          'grid size-11 shrink-0 place-items-center rounded-2xl ' + color
        }
      >
        <Icon className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2 text-xs font-medium text-zinc-500 dark:text-zinc-300">
          <span>
            {topic.category} · {zh ? '级别' : 'Level'} {level} ·{' '}
            {zh ? '约 10 分钟' : '~10 min'}
          </span>
          <ArrowUpRight className="size-4 text-emerald-700 dark:text-emerald-300" />
        </div>
        <h3 className="mt-1 font-bold wrap-anywhere">{topic.title}</h3>
        <p className="mt-1 text-sm leading-5 text-zinc-600 dark:text-zinc-300">
          {topic.description}
        </p>
      </div>
    </Link>
  );
}

type Tutor = { id: number; name: string; avatar: string; region: string };
export function TopicBrowser({
  topics,
  tutors,
  userId,
  language,
  level,
}: {
  topics: TopicCardData[];
  tutors: Tutor[];
  userId: string;
  language: string;
  level: number;
}) {
  const zh = useLocale() === 'zh';
  const [people, setPeople] = useTabValue(
    'explore:people',
    !topics.length && tutors.length > 0
  );
  const [query, setQuery] = useTabValue<string>('explore:query', '');
  const [group, setGroup] = useTabValue<string>('explore:group', '');
  const choices = [
    ...new Set(
      people ? tutors.map((t) => t.region) : topics.map((t) => t.category)
    ),
  ].filter(Boolean);
  const match = (name: string, category: string) =>
    (!group || group === category) &&
    (name + ' ' + category).toLowerCase().includes(query.trim().toLowerCase());
  const filtered = topics.filter((t) =>
    match(t.title + ' ' + t.description, t.category)
  );
  const results = tutors.filter((t) => match(t.name, t.region));
  const placeholder = people
    ? zh
      ? '搜索导师或地区'
      : 'Search tutors or regions'
    : zh
      ? '搜索话题'
      : 'Search topics';
  return (
    <section>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-2xl bg-zinc-100 p-1 dark:bg-white/10">
          {[zh ? '话题' : 'Topics', zh ? '导师' : 'Tutors'].map((label, i) => (
            <button
              type="button"
              key={label}
              aria-pressed={people === !!i}
              onClick={() => {
                setPeople(!!i);
                setGroup('');
                setQuery('');
              }}
              className="min-h-11 rounded-xl px-5 text-sm font-bold aria-pressed:bg-emerald-700 aria-pressed:text-white"
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex min-h-12 min-w-44 flex-1 items-center gap-2 rounded-2xl border bg-white px-4 focus-within:ring-2 focus-within:ring-emerald-600 dark:bg-zinc-900">
          <Search className="size-4" />
          <input
            type="search"
            aria-label={placeholder}
            placeholder={placeholder}
            className="w-full min-w-0 outline-none"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {choices.length > 1 && (
          <select
            className="min-h-12 max-w-full rounded-xl border bg-white px-3 text-base font-semibold dark:bg-zinc-900"
            value={group}
            aria-label={
              people ? (zh ? '地区' : 'Region') : zh ? '分类' : 'Category'
            }
            onChange={(e) => setGroup(e.target.value)}
          >
            <option value="">
              {people
                ? zh
                  ? '全部地区'
                  : 'All regions'
                : zh
                  ? '全部分类'
                  : 'All categories'}
            </option>
            {choices.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        )}
      </div>
      <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {people
          ? results.map((t) => (
              <TutorLink
                key={t.id}
                userId={userId}
                language={language}
                id={t.id}
                className="flex items-center gap-3 rounded-2xl border bg-white p-4 hover:border-emerald-500 dark:bg-white/5"
              >
                <img
                  src={t.avatar}
                  alt=""
                  loading="lazy"
                  className="size-14 rounded-full object-cover"
                />
                <div className="flex-1">
                  <div className="font-bold">{t.name}</div>
                  <div className="text-sm text-zinc-500">{t.region}</div>
                </div>
                <span className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                  {zh ? '开始练习' : 'Practice'}
                </span>
                <ArrowUpRight className="size-4" />
              </TutorLink>
            ))
          : filtered.map((t) => (
              <TopicCard key={t.id} topic={t} level={level} />
            ))}
      </div>
      {!(people ? results : filtered).length && (
        <p role="status" className="py-8 text-center">
          {zh ? '没有匹配结果。' : 'No matches.'}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => {
              setQuery('');
              setGroup('');
            }}
          >
            {zh ? '清除筛选' : 'Clear filters'}
          </button>
        </p>
      )}
    </section>
  );
}

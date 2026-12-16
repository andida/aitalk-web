import { startLessonAction } from '@/features/aitalk/actions';
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Clock,
  PlayCircle,
} from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { Badge } from '@/shared/components/ui/badge';
import { Button, buttonVariants } from '@/shared/components/ui/button';
import { Progress } from '@/shared/components/ui/progress';
import { cn } from '@/shared/lib/utils';

import { groupPlanItemsByUnit, lessonEntryState } from '../lib/course-plan';
import { presentLesson } from '../lib/course-presentation';
import type {
  CourseLessonI18n,
  LessonListDetail,
  UserLearningPlanItem,
  UserLessonProgress,
} from '../types';
import { CourseLevelPicker } from './course-level-picker';
import { LessonSubmit } from './lesson-submit';
import { LessonUnit } from './tab-memory';

// Revisiting the current lesson and reviewing finished work are read-only.
// Use the server action only to start a lesson or move the plan's cursor.
function LessonEntry({
  children,
  lessonId,
  locale,
  planId,
  readOnly,
  practice = false,
  className,
}: {
  children: React.ReactNode;
  lessonId: number;
  locale: string;
  planId?: number | null;
  readOnly: boolean;
  practice?: boolean;
  className: string;
}) {
  if (readOnly)
    return (
      <Link
        prefetch={practice}
        href={
          practice ? '/practice?lesson=' + lessonId : '/lessons/' + lessonId
        }
        className={className}
      >
        {children}
      </Link>
    );
  return (
    <form
      action={startLessonAction.bind(null, locale, lessonId, planId, practice)}
    >
      <LessonSubmit className={className}>{children}</LessonSubmit>
    </form>
  );
}

export function LessonHero({
  lesson,
  i18n,
  progress,
  planId,
  language,
  level,
  locale,
  courseCompleted = false,
}: {
  lesson: LessonListDetail | null;
  i18n?: CourseLessonI18n | null;
  progress?: UserLessonProgress | null;
  planId?: number;
  language: string;
  level?: string | null;
  locale: string;
  courseCompleted?: boolean;
}) {
  const zh = locale === 'zh';
  const percent = progress?.progress_percent ?? 0;
  const entry = lessonEntryState(
    courseCompleted ? 'completed' : progress?.status,
    true
  );
  const info = presentLesson(lesson, i18n, locale);
  return (
    <section className="overflow-hidden rounded-[1.65rem] border border-emerald-800/10 bg-gradient-to-br from-[#ddf7e9] via-emerald-50 to-white p-4 shadow-sm md:p-7 dark:border-white/10 dark:from-emerald-950 dark:via-zinc-900 dark:to-zinc-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
          {courseCompleted
            ? zh
              ? '课程已完成'
              : 'Course completed'
            : zh
              ? '接下来学'
              : 'Your next lesson'}
          <span className="font-medium max-[380px]:hidden"> · {language}</span>
        </div>
        <CourseLevelPicker language={language} level={level} />
      </div>
      <div className="my-4 flex items-center gap-3 md:gap-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-[1.6rem] leading-tight font-bold tracking-tight text-balance wrap-anywhere md:text-4xl">
            {info.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-zinc-700 md:text-base dark:text-zinc-300">
            {info.subtitle}
          </p>
        </div>
        {info.icon && (
          <img
            src={info.icon}
            alt=""
            width={104}
            height={104}
            fetchPriority="high"
            className="size-[clamp(4.25rem,21vw,6.5rem)] shrink-0 object-contain"
          />
        )}
      </div>
      <div className="mb-2 flex items-center justify-between gap-2 text-xs font-semibold text-emerald-950/75 dark:text-emerald-100">
        <span>
          {zh ? '本课进度' : 'Lesson progress'} · {percent}%
        </span>
        {lesson && (
          <span className="inline-flex items-center gap-1">
            <Clock className="size-3.5" />
            {lesson.duration_minutes ?? lesson.durationMinutes ?? 10}{' '}
            {zh ? '分钟' : 'min'}
          </span>
        )}
      </div>
      <Progress
        aria-label={zh ? '本课进度' : 'Lesson progress'}
        value={percent}
        className="h-1.5 bg-emerald-900/10 dark:bg-white/10 [&_[data-slot=progress-indicator]]:bg-emerald-600"
      />
      {lesson && (
        <div className="mt-5 grid grid-cols-[1fr_auto] gap-2 sm:flex">
          <LessonEntry
            practice
            lessonId={lesson.id}
            locale={locale}
            planId={planId}
            readOnly={entry.readOnly}
            className={cn(
              buttonVariants(),
              'h-12 w-full rounded-2xl bg-emerald-700 px-2 text-base font-bold text-white shadow-sm hover:bg-emerald-800 active:bg-emerald-900 sm:w-auto sm:min-w-40 sm:px-4'
            )}
          >
            <PlayCircle className="size-5" />
            {zh ? entry.zh : entry.label}
          </LessonEntry>
          <Link
            href={'/lessons/' + lesson.id}
            prefetch={true}
            aria-label={zh ? '课程资料' : 'Lesson materials'}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-emerald-700/20 bg-white/70 px-2 text-sm font-bold text-emerald-800 hover:bg-emerald-100 active:bg-emerald-200 sm:px-4 dark:bg-white/10 dark:text-emerald-100"
          >
            <BookOpen className="size-4" />
            {zh ? '资料' : 'Materials'}
          </Link>
        </div>
      )}
    </section>
  );
}

export function LessonPath({
  compact = false,
  items,
  currentLessonId,
  currentProgress,
  locale,
  planId,
  translations = {},
}: {
  compact?: boolean;
  items: UserLearningPlanItem[];
  currentLessonId?: number | null;
  currentProgress?: UserLessonProgress | null;
  locale: string;
  planId?: number | null;
  translations?: Record<number, CourseLessonI18n>;
}) {
  const zh = locale === 'zh';
  if (items.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-emerald-950/20 bg-white p-8 text-center dark:border-white/15 dark:bg-white/5">
        <div className="text-lg font-black">
          {zh ? '暂无课程' : 'No lesson path yet'}
        </div>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-300">
          {zh
            ? '目前没有符合设置的课程，可以先自由练习或调整学习级别。'
            : 'There are no lessons available for your learning settings yet. You can practice freely or update your learning level.'}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Button asChild>
            <Link href="/practice?mode=free">
              {zh ? '自由练习' : 'Free practice'}
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/me">{zh ? '学习设置' : 'Learning settings'}</Link>
          </Button>
        </div>
      </div>
    );
  }

  const groups = groupPlanItemsByUnit(items);
  const level =
    items[0]?.lesson_list_detail?.level_id ??
    items[0]?.lesson_list_detail?.levelId ??
    1;
  const completedCount = items.filter(
    (item) => item.status === 'completed'
  ).length;

  return (
    <div className="grid min-w-0 grid-cols-1 gap-5">
      {!compact ? (
        <div className="flex flex-col gap-3 rounded-3xl border border-emerald-950/10 bg-white p-5 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-white/5">
          <div>
            <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
              {zh ? '当前课程' : 'Your current course'}
            </div>
            <div className="mt-1 text-xl font-black">
              {zh ? '级别' : 'Level'} {level} · {groups.length}{' '}
              {zh ? '个单元' : groups.length === 1 ? 'unit' : 'units'}
            </div>
            <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
              {currentLessonId && (
                <a
                  href="#current-lesson"
                  className="inline-flex min-h-11 items-center font-bold text-emerald-700 hover:underline dark:text-emerald-300"
                >
                  {zh ? '定位当前课' : 'Find current lesson'} ↓
                </a>
              )}
            </p>
          </div>
          <Badge
            variant="secondary"
            className="w-fit rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-100"
          >
            {completedCount}/{items.length}{' '}
            {zh ? '课已完成' : 'lessons complete'}
          </Badge>
        </div>
      ) : null}

      {groups.map((group, groupIndex) => {
        const unitTranslation = group.items
          .map((item) => translations[item.lesson_id])
          .find((item) => item?.unit_name);
        const fallbackUnit = presentLesson(
          group.items[0]?.lesson_list_detail ?? null,
          unitTranslation,
          locale
        ).unit;
        const unitTitle = unitTranslation?.unit_name?.startsWith('[')
          ? fallbackUnit || group.name
          : unitTranslation?.unit_name || group.name;
        const unitSubtitle = unitTranslation?.unit_subtitle || group.subtitle;
        const unitLabel = (zh ? '单元 ' : 'Unit ') + (groupIndex + 1);
        const generic = /^Unit [0-9]+$/i.test(unitTitle);
        const completedInUnit = group.items.filter(
          (item) => item.status === 'completed'
        ).length;
        const unitPercent = Math.round(
          (completedInUnit / group.items.length) * 100
        );

        return (
          <LessonUnit
            memoryKey={JSON.stringify([
              'unit',
              compact,
              planId,
              currentLessonId,
              group.key,
            ])}
            open={
              compact ||
              group.items.some((item) => item.lesson_id === currentLessonId) ||
              !currentLessonId
            }
            key={`${currentLessonId}-${group.key}`}
            aria-labelledby={`course-unit-${groupIndex}`}
            className="group/unit relative rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-white/5"
          >
            <summary className="flex cursor-pointer list-none flex-col gap-3 pr-7 sm:flex-row sm:items-center sm:justify-between sm:pr-0 [&::-webkit-details-marker]:hidden">
              <ChevronDown className="absolute right-5 size-5 transition-transform group-open/unit:rotate-180 sm:static sm:order-last" />
              <div>
                {!generic && !compact && (
                  <div className="text-xs font-black tracking-wider text-emerald-700 uppercase dark:text-emerald-300">
                    {unitLabel}
                  </div>
                )}
                <h3
                  id={`course-unit-${groupIndex}`}
                  className="mt-1 text-lg font-black"
                >
                  {generic
                    ? compact
                      ? zh
                        ? '本组课程'
                        : 'Lessons'
                      : unitLabel
                    : unitTitle}
                </h3>
                {unitSubtitle &&
                !/^(\[|Level \d+ speaking unit)/i.test(unitSubtitle) ? (
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                    {unitSubtitle}
                  </p>
                ) : null}
              </div>
              <div className="min-w-40">
                <div className="mb-1.5 flex justify-between text-xs font-bold text-zinc-500 dark:text-zinc-400">
                  <span>
                    {completedInUnit}/{group.items.length}{' '}
                    {zh ? '已完成' : 'done'}
                  </span>
                  <span>{unitPercent}%</span>
                </div>
                <Progress
                  value={unitPercent}
                  className="h-2 bg-emerald-100 dark:bg-white/10 [&_[data-slot=progress-indicator]]:bg-emerald-500"
                />
              </div>
            </summary>

            <div className="relative mt-3 grid min-w-0 grid-cols-1 gap-2 border-t pt-2 before:absolute before:top-12 before:bottom-12 before:left-[30px] before:w-px before:bg-emerald-200 dark:before:bg-emerald-800">
              {group.items.map((item, lessonIndex) => {
                const lesson = item.lesson_list_detail;
                const info = presentLesson(
                  lesson ?? null,
                  translations[item.lesson_id],
                  locale
                );
                const completed = item.status === 'completed';
                const current =
                  !completed && item.lesson_id === currentLessonId;
                const status =
                  current && currentProgress !== undefined
                    ? currentProgress?.status
                    : item.status;
                const entry = lessonEntryState(status, current);
                const duration =
                  lesson?.duration_minutes ?? lesson?.durationMinutes ?? 10;
                return (
                  <div
                    id={
                      item.lesson_id === currentLessonId
                        ? 'current-lesson'
                        : undefined
                    }
                    tabIndex={
                      item.lesson_id === currentLessonId ? -1 : undefined
                    }
                    key={`${item.plan_id}-${item.lesson_id}`}
                    className={cn(
                      'relative scroll-mt-24 rounded-2xl border transition-[border-color,box-shadow] duration-200 target:ring-2 target:ring-emerald-500 motion-reduce:transition-none',
                      current
                        ? 'border-emerald-400 bg-emerald-50/60 shadow-sm dark:bg-emerald-500/10'
                        : 'border-transparent hover:border-emerald-200 hover:bg-emerald-50/40 dark:hover:border-emerald-400/30 dark:hover:bg-white/5'
                    )}
                  >
                    <LessonEntry
                      lessonId={item.lesson_id}
                      locale={locale}
                      planId={planId}
                      readOnly={entry.readOnly}
                      className="flex min-h-20 w-full items-center gap-2 rounded-2xl px-2 py-3 text-left focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none active:bg-emerald-100 sm:gap-4 dark:active:bg-white/10"
                    >
                      <div
                        className={cn(
                          'flex size-11 shrink-0 items-center justify-center rounded-2xl text-sm font-black',
                          completed
                            ? 'bg-emerald-700 text-white'
                            : current
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100'
                              : 'bg-zinc-100 text-zinc-500 dark:bg-white/10 dark:text-zinc-300'
                        )}
                      >
                        {completed ? (
                          <CheckCircle2 className="size-5" />
                        ) : info.icon ? (
                          <img
                            src={info.icon}
                            width={40}
                            height={40}
                            loading="lazy"
                            decoding="async"
                            alt=""
                            className="size-10 object-contain"
                          />
                        ) : current ? (
                          <PlayCircle className="size-5" />
                        ) : (
                          lessonIndex + 1
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="min-w-0 text-[15px] leading-snug font-bold wrap-anywhere sm:text-base">
                            {info.title}
                          </div>
                          {current ? (
                            <Badge className="rounded-full bg-emerald-700 text-white">
                              {zh ? '当前' : 'Current'}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-zinc-600 sm:text-sm dark:text-zinc-300">
                          {info.subtitle}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="inline-flex items-center gap-1 text-xs font-bold text-zinc-500 dark:text-zinc-400">
                          <Clock className="size-3.5" />
                          {duration} {zh ? '分钟' : 'min'}
                        </div>
                        <div className="mt-1 text-xs font-black text-zinc-600 dark:text-zinc-300">
                          {zh ? entry.zh : entry.label}
                        </div>
                      </div>
                    </LessonEntry>
                  </div>
                );
              })}
            </div>
          </LessonUnit>
        );
      })}
    </div>
  );
}

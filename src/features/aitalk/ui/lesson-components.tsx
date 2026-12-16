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

import { displayLessonSubtitle, displayLessonTitle } from '../data';
import { groupPlanItemsByUnit } from '../lib/course-plan';
import type {
  CourseLessonI18n,
  LessonListDetail,
  UserLearningPlanItem,
  UserLessonProgress,
} from '../types';
import { CourseLevelPicker } from './course-level-picker';
import { LessonSubmit } from './lesson-submit';

// Revisiting the current lesson and reviewing finished work are read-only.
// Use the server action only to start a lesson or move the plan's cursor.
function LessonEntry({
  children,
  lessonId,
  locale,
  planId,
  readOnly,
  className,
}: {
  children: React.ReactNode;
  lessonId: number;
  locale: string;
  planId?: number | null;
  readOnly: boolean;
  className: string;
}) {
  if (readOnly)
    return (
      <Link
        prefetch={false}
        href={'/lessons/' + lessonId}
        className={className}
      >
        {children}
      </Link>
    );
  return (
    <form action={startLessonAction.bind(null, locale, lessonId, planId)}>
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
  return (
    <section className="rounded-3xl border border-emerald-950/10 bg-emerald-50/70 p-5 shadow-sm md:p-8 dark:border-white/10 dark:bg-emerald-500/10">
      <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
            {courseCompleted
              ? zh
                ? '课程已完成 · 继续巩固'
                : 'Course completed · Keep practicing'
              : zh
                ? '接下来学'
                : 'Your next lesson'}
          </div>
          <h1 className="mt-2 max-w-3xl text-3xl font-black tracking-tight md:text-5xl">
            {displayLessonTitle(lesson, i18n)}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-600 md:text-base dark:text-zinc-300">
            {displayLessonSubtitle(lesson, i18n)}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {lesson && (
              <Link
                href={'/lessons/' + lesson.id}
                prefetch={true}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-emerald-700/20 px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 dark:text-emerald-200"
              >
                <BookOpen className="size-4" />
                {zh ? '课程资料' : 'Lesson materials'}
              </Link>
            )}
            <CourseLevelPicker language={language} level={level} />
            {lesson && (
              <Badge variant="secondary" className="rounded-full">
                <Clock className="size-3" />
                {lesson.duration_minutes ?? lesson.durationMinutes ?? 10}{' '}
                {zh ? '分钟' : 'min'}
              </Badge>
            )}
          </div>
        </div>
        {lesson ? (
          <LessonEntry
            lessonId={lesson.id}
            locale={locale}
            planId={planId}
            readOnly={
              progress?.status === 'completed' ||
              progress?.status === 'in_progress'
            }
            className={cn(
              buttonVariants(),
              'h-12 w-fit rounded-xl bg-emerald-700 px-6 text-base font-bold text-white hover:bg-emerald-800'
            )}
          >
            <PlayCircle className="size-5" />
            {courseCompleted || progress?.status === 'completed'
              ? zh
                ? '复习'
                : 'Review'
              : progress?.status === 'in_progress'
                ? zh
                  ? '继续学习'
                  : 'Continue'
                : zh
                  ? '开始'
                  : 'Start'}
          </LessonEntry>
        ) : null}
      </div>
      <div className="mt-6">
        <div className="mb-2 flex items-center justify-between text-sm font-bold text-zinc-600 dark:text-zinc-300">
          <span>{zh ? '本课进度' : 'Lesson progress'}</span>
          <span>{percent}%</span>
        </div>
        <Progress
          value={percent}
          className="h-3 bg-emerald-100 dark:bg-white/10 [&_[data-slot=progress-indicator]]:bg-emerald-500"
        />
      </div>
    </section>
  );
}

export function LessonPath({
  compact = false,
  items,
  currentLessonId,
  locale,
  planId,
  translations = {},
}: {
  compact?: boolean;
  items: UserLearningPlanItem[];
  currentLessonId?: number | null;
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
                  className="inline-block py-1 font-bold text-emerald-700 hover:underline dark:text-emerald-300"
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
        const unitTitle = unitTranslation?.unit_name || group.name;
        const unitLabel = (zh ? '单元 ' : 'Unit ') + (groupIndex + 1);
        const generic = /^Unit [0-9]+$/i.test(unitTitle);
        const completedInUnit = group.items.filter(
          (item) => item.status === 'completed'
        ).length;
        const unitPercent = Math.round(
          (completedInUnit / group.items.length) * 100
        );

        return (
          <details
            open={
              compact ||
              group.items.some((item) => item.lesson_id === currentLessonId) ||
              !currentLessonId
            }
            key={group.key}
            aria-labelledby={`course-unit-${groupIndex}`}
            className="group/unit relative rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-white/5"
          >
            <summary className="flex cursor-pointer list-none flex-col gap-3 sm:flex-row sm:items-center sm:justify-between [&::-webkit-details-marker]:hidden">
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
                {unitTranslation?.unit_subtitle || group.subtitle ? (
                  <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                    {unitTranslation?.unit_subtitle || group.subtitle}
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

            <div className="relative mt-3 grid min-w-0 grid-cols-1 gap-2 border-t pt-2 before:absolute before:top-12 before:bottom-12 before:left-[33px] before:w-px before:bg-emerald-200 dark:before:bg-emerald-800">
              {group.items.map((item, lessonIndex) => {
                const lesson = item.lesson_list_detail;
                const completed = item.status === 'completed';
                const current =
                  !completed && item.lesson_id === currentLessonId;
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
                      readOnly={
                        completed || (current && item.status === 'in_progress')
                      }
                      className="flex min-h-20 w-full items-center gap-3 rounded-2xl p-3 text-left focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none sm:gap-4"
                    >
                      <div
                        className={cn(
                          'flex size-11 shrink-0 items-center justify-center rounded-2xl text-sm font-black',
                          completed
                            ? 'bg-emerald-500 text-white'
                            : current
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100'
                              : 'bg-zinc-100 text-zinc-500 dark:bg-white/10 dark:text-zinc-300'
                        )}
                      >
                        {completed ? (
                          <CheckCircle2 className="size-5" />
                        ) : current ? (
                          <PlayCircle className="size-5" />
                        ) : (
                          lessonIndex + 1
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <div className="min-w-0 truncate text-sm font-black sm:text-base">
                            {displayLessonTitle(
                              lesson ?? null,
                              translations[item.lesson_id]
                            )}
                          </div>
                          {current ? (
                            <Badge className="rounded-full bg-emerald-500 text-white">
                              {zh ? '当前' : 'Current'}
                            </Badge>
                          ) : null}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-600 sm:text-sm dark:text-zinc-300">
                          {displayLessonSubtitle(
                            lesson ?? null,
                            translations[item.lesson_id]
                          )}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="inline-flex items-center gap-1 text-xs font-bold text-zinc-500 dark:text-zinc-400">
                          <Clock className="size-3.5" />
                          {duration} {zh ? '分钟' : 'min'}
                        </div>
                        <div className="mt-1 text-xs font-black text-zinc-600 dark:text-zinc-300">
                          {completed
                            ? zh
                              ? '复习'
                              : 'Review'
                            : current
                              ? zh
                                ? '继续学习'
                                : 'Continue'
                              : zh
                                ? '开始'
                                : 'Start'}
                        </div>
                      </div>
                    </LessonEntry>
                  </div>
                );
              })}
            </div>
          </details>
        );
      })}
    </div>
  );
}

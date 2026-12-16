import { redirect } from 'next/navigation';
import {
  getActiveLearningPlan,
  getPageProfile,
  getProfileCompleteness,
  getStudyDays,
  getTeachers,
  getTopicExercises,
} from '@/features/aitalk/data';
import { normalizeLearningLevel } from '@/features/aitalk/lib/course-plan';
import { withLocale } from '@/features/aitalk/lib/paths';
import { topicCard } from '@/features/aitalk/lib/topic-cards';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { Deferred } from '@/features/aitalk/ui/deferred';
import { LessonHero, LessonPath } from '@/features/aitalk/ui/lesson-components';
import { StudyDayCount } from '@/features/aitalk/ui/study-calendar';
import { TopicCard } from '@/features/aitalk/ui/topic-browser';
import { TutorLink } from '@/features/aitalk/ui/tutor-preference';
import { CalendarDays, Flame, MessageCircle, Sparkles } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';

// Reuse recent navigations in this tab. Mutations invalidate via revalidatePath.
export const unstable_dynamicStaleTime = 30;

export default async function AitalkAppPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await createAitalkServerClient();
  const profile = await getPageProfile(supabase).catch(() => null);
  if (!profile || !getProfileCompleteness(profile)) {
    redirect(withLocale('/onboarding', locale));
  }

  const plan = getActiveLearningPlan(supabase, true).catch(() => null);
  const teachers = getTeachers(
    supabase,
    profile.learn_language || undefined
  ).catch(() => []);
  const topics = getTopicExercises(supabase, profile.native_language).catch(
    () => []
  );
  const days = getStudyDays(supabase).catch(() => null);
  const zh = locale === 'zh';
  const goal = profile.daily_study_minutes || 10;
  return (
    <div className="mx-auto max-w-7xl px-3 py-4 sm:px-5 md:px-8 md:py-10">
      <div className="mb-4 flex items-center justify-between gap-2 md:mb-6">
        <div>
          <div className="hidden text-sm font-bold text-emerald-700 md:block dark:text-emerald-300">
            {zh ? '首页' : 'Home'}
          </div>
          <h1 className="text-xl font-bold tracking-tight wrap-anywhere sm:text-3xl md:text-4xl">
            {zh
              ? '你好，' + (profile.nick_name || '同学')
              : profile.nick_name
                ? 'Hi, ' + profile.nick_name
                : 'Ready to practice?'}
          </h1>
        </div>
        <Button
          asChild
          className="h-11 rounded-xl border border-emerald-800/20 bg-white px-3 text-emerald-800 hover:bg-emerald-100 active:scale-95 motion-reduce:transform-none dark:bg-emerald-900 dark:text-white"
        >
          <Link href="/practice?mode=free">
            <MessageCircle className="size-5" />
            {zh ? '自由练习' : 'Quick practice'}
          </Link>
        </Button>
      </div>

      <Deferred
        data={plan}
        fallback={
          <div className="h-72 animate-pulse rounded-3xl bg-emerald-50 motion-reduce:animate-none dark:bg-white/10" />
        }
      >
        {(activePlan) => (
          <LessonHero
            lesson={activePlan?.lesson ?? null}
            i18n={activePlan?.lessonI18n}
            progress={activePlan?.progress}
            planId={activePlan?.plan?.id}
            language={profile?.learn_language || 'English'}
            level={profile?.level_language}
            locale={locale}
          />
        )}
      </Deferred>
      <Deferred
        data={days}
        fallback={
          <div className="mt-4 h-32 animate-pulse rounded-3xl bg-emerald-50 motion-reduce:animate-none dark:bg-white/10" />
        }
      >
        {(days) => (
          <div className="mt-4 grid grid-cols-3 gap-2 md:gap-4">
            <StatCard
              icon={CalendarDays}
              label={zh ? '学习天数' : 'Study days'}
              value={<StudyDayCount userId={profile.user_id} days={days} />}
            />
            <StatCard
              icon={Sparkles}
              label={zh ? '每日目标' : 'Daily goal'}
              value={
                <span className="text-emerald-700 dark:text-emerald-300">
                  {goal}{' '}
                  <span className="text-sm text-zinc-500">
                    {zh ? '分钟' : 'min'}
                  </span>
                </span>
              }
            />
            <StatCard
              icon={Flame}
              label={zh ? '连续学习' : 'Day streak'}
              value={
                <StudyDayCount streak userId={profile.user_id} days={days} />
              }
            />
          </div>
        )}
      </Deferred>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-black">
              {zh ? '当前课程' : 'Your path'}
            </h2>
            <Link
              href="/lessons"
              className="inline-flex min-h-11 items-center text-sm font-bold text-emerald-700 dark:text-emerald-300"
            >
              {zh ? '查看全部' : 'View all'}
            </Link>
          </div>
          <Deferred
            data={plan}
            fallback={
              <div className="h-96 animate-pulse rounded-3xl bg-white dark:bg-white/10" />
            }
          >
            {(activePlan) => {
              const items = activePlan?.items || [];
              const pos = Math.max(
                0,
                items.findIndex((t) => t.lesson_id === activePlan?.lesson?.id)
              );
              const preview = items.slice(
                Math.floor(pos / 5) * 5,
                Math.floor(pos / 5) * 5 + 5
              );
              const translations = activePlan?.translations;
              return (
                <LessonPath
                  compact
                  items={preview}
                  translations={translations}
                  currentLessonId={activePlan?.lesson?.id}
                  currentProgress={activePlan?.progress}
                  locale={locale}
                  planId={activePlan?.plan?.id}
                />
              );
            }}
          </Deferred>
        </section>

        <section className="grid gap-4">
          <Deferred
            data={teachers}
            fallback={
              <div className="h-64 animate-pulse rounded-3xl bg-white dark:bg-white/10" />
            }
          >
            {(teachers) => (
              <Card className="rounded-3xl border-emerald-950/10 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
                <CardContent className="px-5">
                  <h2 className="text-xl font-black">
                    {zh ? '口语导师' : 'Tutor team'}
                  </h2>
                  <div className="mt-4 grid gap-3">
                    {teachers.slice(0, 3).map((teacher) => (
                      <TutorLink
                        userId={profile.user_id}
                        language={profile.learn_language!}
                        id={teacher.id}
                        key={teacher.id}
                        className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-3 dark:bg-white/10"
                      >
                        <img
                          loading="lazy"
                          decoding="async"
                          src={
                            teacher.avatar_url ||
                            teacher.avatarUrl ||
                            '/logo.svg'
                          }
                          alt={teacher.name}
                          className="size-12 rounded-full object-cover"
                        />
                        <div>
                          <div className="font-black">{teacher.name}</div>
                          <div className="text-sm text-zinc-600 dark:text-zinc-300">
                            {teacher.nationality || profile?.learn_language}
                          </div>
                        </div>
                      </TutorLink>
                    ))}
                    {teachers.length === 0 ? (
                      <p className="text-sm text-zinc-600 dark:text-zinc-300">
                        {zh
                          ? '导师列表暂时不可用，仍可开始课程或自由练习。'
                          : 'Your tutor team is getting ready. You can still start a guided lesson or free practice.'}
                      </p>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            )}
          </Deferred>
          <Deferred
            data={topics}
            fallback={
              <div className="h-80 animate-pulse rounded-3xl bg-white dark:bg-white/10" />
            }
          >
            {(topics) => (
              <Card className="rounded-3xl border-emerald-950/10 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
                <CardContent className="px-5">
                  <h2 className="text-xl font-black">
                    {zh ? '练习话题' : 'Speaking prompts'}
                  </h2>
                  <div className="mt-4 grid gap-3">
                    {topics.slice(0, 3).map((topic) => (
                      <TopicCard
                        key={topic.id}
                        topic={topicCard(
                          topic,
                          locale,
                          profile.learn_language_code
                        )}
                        level={normalizeLearningLevel(profile.level_language)}
                      />
                    ))}
                    {topics.length === 0 ? (
                      <div className="rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/70 p-4 dark:border-emerald-400/30 dark:bg-emerald-500/10">
                        <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                          {zh
                            ? '暂无推荐话题，可以先开始自由练习。'
                            : 'Conversation prompts are getting ready. You can start free practice now and choose what you want to discuss.'}
                        </p>
                        <Button
                          asChild
                          variant="outline"
                          className="mt-3 h-11 rounded-xl border-emerald-200 bg-white text-emerald-700 hover:bg-emerald-100 dark:border-emerald-400/30 dark:bg-white/10 dark:text-emerald-100"
                        >
                          <Link href="/practice?mode=free">
                            <MessageCircle className="size-4" />
                            {zh ? '开始自由练习' : 'Start free practice'}
                          </Link>
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            )}
          </Deferred>{' '}
        </section>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="min-w-0 rounded-2xl border border-emerald-950/10 bg-white px-2 py-3 shadow-sm md:p-5 dark:border-white/10 dark:bg-white/5">
      <Icon className="size-6 text-emerald-600 dark:text-emerald-300" />
      <div className="mt-2 text-xl font-black md:text-3xl">{value}</div>
      <div className="text-xs font-semibold text-zinc-600 sm:text-sm dark:text-zinc-400">
        {label}
      </div>
    </div>
  );
}

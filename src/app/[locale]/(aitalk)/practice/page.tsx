import { notFound, redirect } from 'next/navigation';
import {
  buildTopicTutorPrompt,
  getActiveLearningPlan,
  getLessonById,
  getLessonI18n,
  getLessonPracticeConfig,
  getLessonSteps,
  getNextPlanLessonId,
  getPageProfile,
  getPageProgress,
  getProfileCompleteness,
  getTeachers,
  getTopicExerciseById,
} from '@/features/aitalk/data';
import { normalizeLearningLevel } from '@/features/aitalk/lib/course-plan';
import { presentLesson } from '@/features/aitalk/lib/course-presentation';
import {
  getFreeTalkTopic,
  parsePracticeQuery,
  sanitizeTopicText,
} from '@/features/aitalk/lib/free-talk-topics';
import { getLessonOpening } from '@/features/aitalk/lib/lesson-opening';
import { withLocale } from '@/features/aitalk/lib/paths';
import { loadCoursePractice } from '@/features/aitalk/lib/practice-session';
import { topicCard } from '@/features/aitalk/lib/topic-cards';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import type { FreeTalkTopic } from '@/features/aitalk/types';
import { FreeTalkTopicSelector } from '@/features/aitalk/ui/free-talk-topic-selector';
import { PracticeClient } from '@/features/aitalk/ui/practice-client';

// Reuse recent navigations in this tab. Mutations invalidate via revalidatePath.
export const unstable_dynamicStaleTime = 30;

export default async function PracticePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{
    lesson?: string;
    mode?: string;
    topic?: string;
    topicKey?: string;
    tutor?: string;
  }>;
}) {
  const { locale } = await params;
  const rawQuery = await searchParams;
  const { lessonId, mode, topicId, topicKey } = parsePracticeQuery(rawQuery);
  if (
    (rawQuery.lesson !== undefined && !lessonId) ||
    (rawQuery.topic !== undefined && !topicId)
  )
    notFound();
  const supabase = await createAitalkServerClient();
  const profile = await getPageProfile(supabase);
  if (!profile || !getProfileCompleteness(profile)) {
    redirect(withLocale('/onboarding', locale));
  }

  const isLocalFreeTalk = mode === 'free' && !lessonId && !topicId;
  const localTopic = isLocalFreeTalk ? getFreeTalkTopic(topicKey) : null;
  if (isLocalFreeTalk && !localTopic) {
    return (
      <FreeTalkTopicSelector invalidTopicKey={Boolean(rawQuery.topicKey)} />
    );
  }

  const [course, teachers, databaseTopic] = await Promise.all([
    localTopic || topicId
      ? Promise.resolve(null)
      : loadCoursePractice(lessonId, rawQuery.mode, {
          getActivePlan: () => getActiveLearningPlan(supabase),
          getLesson: (id) => getLessonById(supabase, id),
          getProgress: (id) => getPageProgress(supabase, id),
          getSteps: (id) => getLessonSteps(supabase, id),
        }),
    getTeachers(supabase, profile?.learn_language || undefined).catch(() => []),
    topicId ? getTopicExerciseById(supabase, topicId) : Promise.resolve(null),
  ]);
  if (topicId && !databaseTopic) notFound();
  if (!localTopic && !topicId && !course) {
    if (lessonId) notFound();
    redirect(withLocale('/lessons', locale));
  }
  const lesson = course?.lesson ?? null;
  const activePlan = course?.activePlan ?? null;
  const translated = lesson
    ? activePlan?.lesson?.id === lesson.id
      ? activePlan.lessonI18n
      : await getLessonI18n(supabase, lesson.id, profile).catch(() => null)
    : null;
  const card = databaseTopic
    ? topicCard(databaseTopic, locale, profile.learn_language_code)
    : null;
  const zh = locale === 'zh';
  const conversationTopic: FreeTalkTopic | null = localTopic
    ? localTopic
    : databaseTopic && card
      ? {
          key: `explore-${databaseTopic.id}`,
          title: sanitizeTopicText(card.title, 80),
          description: sanitizeTopicText(card.description, 180),
          openingPrompt: sanitizeTopicText(card.question, 240),
          context: sanitizeTopicText(buildTopicTutorPrompt(databaseTopic), 800),
          emoji: '💬',
          recommendedLevel: `L${normalizeLearningLevel(
            profile?.level_language
          )}`,
          minutes: 10,
        }
      : null;
  const lessonProgress = course?.progress ?? null;
  const practiceMode = conversationTopic ? 'topic_free' : course!.practiceMode;
  const practiceConfig = getLessonPracticeConfig(course?.steps ?? []);
  const nextLessonId = lesson
    ? getNextPlanLessonId(activePlan, lesson.id)
    : null;
  const returnHref = conversationTopic
    ? localTopic
      ? '/practice?mode=free'
      : '/explore'
    : lesson
      ? `/lessons/${lesson.id}`
      : '/app';
  const returnLabel = conversationTopic
    ? localTopic
      ? zh
        ? '选择其他话题'
        : 'Choose another topic'
      : zh
        ? '返回探索'
        : 'Back to explore'
    : lesson
      ? zh
        ? '返回课程详情'
        : 'Back to lesson'
      : zh
        ? '返回首页'
        : 'Back to home';

  return (
    <PracticeClient
      lessonTitle={
        lesson ? presentLesson(lesson, translated, locale).title : undefined
      }
      conversationTopic={conversationTopic}
      lesson={lesson}
      lessonOpening={getLessonOpening(
        lesson,
        practiceMode,
        profile.learn_language
      )}
      locale={locale}
      learnerLevel={normalizeLearningLevel(profile?.level_language)}
      planId={
        conversationTopic ? undefined : (activePlan?.plan?.id ?? undefined)
      }
      practiceMode={practiceMode}
      progressStatus={lessonProgress?.status ?? undefined}
      returnHref={returnHref}
      returnLabel={returnLabel}
      requiredTurns={practiceConfig.requiredTurns}
      successCriteria={practiceConfig.successCriteria}
      nextLessonId={nextLessonId ?? undefined}
      userId={profile?.user_id}
      learnLanguage={profile?.learn_language || 'English'}
      nativeLanguage={
        profile?.native_language || profile?.native_language_code || 'English'
      }
      speechLocale={profile?.learn_language_code || 'en-US'}
      initialTutor={teachers.find((t) => String(t.id) === rawQuery.tutor)?.id}
      teachers={teachers.map((teacher) => ({
        id: teacher.id,
        name: teacher.name,
        avatar: teacher.avatar_url || teacher.avatarUrl,
        voice: teacher.voice_name || teacher.voiceName,
        style: teacher.style,
        description:
          teacher.nationality || teacher.lang_region || teacher.langRegion,
      }))}
    />
  );
}

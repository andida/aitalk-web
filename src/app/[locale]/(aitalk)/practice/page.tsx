import { notFound, redirect } from 'next/navigation';
import {
  buildTopicTutorPrompt,
  displayTopicPrompt,
  displayTopicTitle,
  getActiveLearningPlan,
  getLessonById,
  getLessonPracticeConfig,
  getLessonProgress,
  getLessonSteps,
  getNextPlanLessonId,
  getProfile,
  getProfileCompleteness,
  getTeachers,
  getTopicExerciseById,
} from '@/features/aitalk/data';
import { normalizeLearningLevel } from '@/features/aitalk/lib/course-plan';
import {
  getFreeTalkTopic,
  parsePracticeQuery,
  sanitizeTopicText,
} from '@/features/aitalk/lib/free-talk-topics';
import { withLocale } from '@/features/aitalk/lib/paths';
import { loadCoursePractice } from '@/features/aitalk/lib/practice-session';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import type { FreeTalkTopic } from '@/features/aitalk/types';
import { AitalkAppShell } from '@/features/aitalk/ui/app-shell';
import { FreeTalkTopicSelector } from '@/features/aitalk/ui/free-talk-topic-selector';
import { PracticeClient } from '@/features/aitalk/ui/practice-client';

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
  const profile = await getProfile(supabase);
  if (!profile || !getProfileCompleteness(profile)) {
    redirect(withLocale('/onboarding', locale));
  }

  const isLocalFreeTalk = mode === 'free' && !lessonId && !topicId;
  const localTopic = isLocalFreeTalk ? getFreeTalkTopic(topicKey) : null;
  if (isLocalFreeTalk && !localTopic) {
    return (
      <AitalkAppShell active="/practice">
        <FreeTalkTopicSelector invalidTopicKey={Boolean(rawQuery.topicKey)} />
      </AitalkAppShell>
    );
  }

  const [course, teachers, databaseTopic] = await Promise.all([
    localTopic || topicId
      ? Promise.resolve(null)
      : loadCoursePractice(lessonId, rawQuery.mode, {
          getActivePlan: () => getActiveLearningPlan(supabase),
          getLesson: (id) => getLessonById(supabase, id),
          getProgress: (id) => getLessonProgress(supabase, id),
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
  const conversationTopic: FreeTalkTopic | null = localTopic
    ? localTopic
    : databaseTopic
      ? {
          key: `explore-${databaseTopic.id}`,
          title: sanitizeTopicText(displayTopicTitle(databaseTopic), 80),
          description: sanitizeTopicText(
            displayTopicPrompt(databaseTopic),
            180
          ),
          openingPrompt: sanitizeTopicText(
            displayTopicPrompt(databaseTopic),
            240
          ),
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
      ? 'Choose another topic'
      : 'Back to explore'
    : lesson
      ? 'Back to lesson'
      : 'Back to home';

  return (
    <AitalkAppShell active="/practice">
      <PracticeClient
        conversationTopic={conversationTopic}
        lesson={lesson}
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
    </AitalkAppShell>
  );
}

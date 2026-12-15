import { redirect } from 'next/navigation';
import {
  getProfile,
  getProfileCompleteness,
  getTeachers,
  getTopicExercises,
} from '@/features/aitalk/data';
import { normalizeLearningLevel } from '@/features/aitalk/lib/course-plan';
import { withLocale } from '@/features/aitalk/lib/paths';
import { topicCard } from '@/features/aitalk/lib/topic-cards';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { AitalkAppShell } from '@/features/aitalk/ui/app-shell';
import { TopicBrowser } from '@/features/aitalk/ui/topic-browser';

export default async function ExplorePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await createAitalkServerClient();
  const profile = await getProfile(supabase).catch(() => null);
  if (!profile || !getProfileCompleteness(profile)) {
    redirect(withLocale('/onboarding', locale));
  }

  const [teachers, topics] = await Promise.all([
    getTeachers(supabase, profile?.learn_language || undefined).catch(() => []),
    getTopicExercises(supabase, profile?.native_language).catch(() => []),
  ]);

  const zh = locale === 'zh';
  return (
    <AitalkAppShell active="/explore">
      <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-10">
        <h1 className="mb-6 text-3xl font-black tracking-tight">
          {zh ? '探索' : 'Explore'}
        </h1>
        <TopicBrowser
          userId={profile.user_id}
          language={profile.learn_language!}
          level={normalizeLearningLevel(profile.level_language)}
          topics={topics.map((t) =>
            topicCard(t, locale, profile.learn_language_code)
          )}
          tutors={teachers.map((t) => ({
            id: t.id,
            name: t.name,
            avatar: t.avatar_url || t.avatarUrl || '/logo.svg',
            region:
              t.nationality ||
              t.lang_region ||
              t.langRegion ||
              t.language ||
              '',
          }))}
        />
      </div>
    </AitalkAppShell>
  );
}

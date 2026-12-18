import { redirect } from 'next/navigation';
import {
  getActiveLearningPlan,
  getPageProfile,
  getProfileCompleteness,
} from '@/features/aitalk/data';
import { withLocale } from '@/features/aitalk/lib/paths';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { LessonHero, LessonPath } from '@/features/aitalk/ui/lesson-components';
import { TabScroll } from '@/features/aitalk/ui/tab-memory';

export const metadata = { robots: { index: false, follow: false } };

// Reuse recent navigations in this tab. Mutations invalidate via revalidatePath.
export const unstable_dynamicStaleTime = 30;

export default async function LessonsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await createAitalkServerClient();
  const profile = await getPageProfile(supabase);
  if (!getProfileCompleteness(profile)) {
    redirect(withLocale('/onboarding', locale));
  }

  const activePlan = await getActiveLearningPlan(supabase, true);
  const translations = activePlan?.translations;
  const courseCompleted =
    activePlan.items.length > 0 &&
    activePlan.items.every((item) => item.status === 'completed');

  return (
    <div className="mx-auto max-w-6xl px-3 py-4 sm:px-5 md:px-8 md:py-10">
      <TabScroll tab="lessons" />
      <LessonHero
        courseCompleted={courseCompleted}
        lesson={activePlan?.lesson ?? null}
        i18n={activePlan?.lessonI18n}
        progress={activePlan?.progress}
        planId={activePlan?.plan?.id}
        language={profile?.learn_language || 'English'}
        level={profile?.level_language}
        locale={locale}
      />
      <section className="mt-5 md:mt-8">
        <h2 className="mb-4 text-2xl font-black tracking-tight">
          {locale === 'zh' ? '课程路线' : 'Course path'}
        </h2>
        <LessonPath
          translations={translations}
          items={activePlan?.items ?? []}
          currentLessonId={activePlan?.lesson?.id}
          currentProgress={activePlan?.progress}
          locale={locale}
          planId={activePlan?.plan?.id}
        />
      </section>
    </div>
  );
}

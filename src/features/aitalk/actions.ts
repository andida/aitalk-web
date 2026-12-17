'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import {
  AITALK_APP_HOME,
  AITALK_LOGIN_PATH,
  AITALK_ONBOARDING_PATH,
} from './constants';
import {
  changeCourseLevel,
  createOrUpdateLearningPlan,
  getLessonProgress,
  getTextSpeech,
  requireUser,
  startLessonProgress,
  upsertProfile,
} from './data';
import { withLocale } from './lib/paths';
import { resolveAitalkSpeechStyle, resolveAitalkVoiceName } from './lib/tts';
import { createAitalkServerClient } from './supabase/server';
import {
  prepareTutorTurn,
  type TutorInput,
  type TutorResult,
} from './tutor-turn';
import type { OnboardingInput } from './types';

function parseOnboarding(formData: FormData): OnboardingInput {
  const dailyStudyMinutes = Number.parseInt(
    String(formData.get('dailyStudyMinutes') || '10'),
    10
  );

  return {
    nativeLanguage: String(formData.get('nativeLanguage') || ''),
    nativeLanguageCode: String(formData.get('nativeLanguageCode') || ''),
    learnLanguage: String(formData.get('learnLanguage') || ''),
    learnLanguageCode: String(formData.get('learnLanguageCode') || ''),
    levelLanguage: String(formData.get('levelLanguage') || ''),
    learningGoal: String(formData.get('learningGoal') || ''),
    learningFocus: String(formData.get('learningFocus') || ''),
    dailyStudyMinutes: Number.isFinite(dailyStudyMinutes)
      ? dailyStudyMinutes
      : 10,
    nickName: String(formData.get('nickName') || ''),
  };
}

export async function completeOnboardingAction(
  locale: string,
  _prevState: { error?: string } | undefined,
  formData: FormData
) {
  try {
    const supabase = await createAitalkServerClient();
    const payload = parseOnboarding(formData);

    const missing = Object.entries(payload).filter(([, value]) => {
      return (
        value === undefined || value === null || String(value).length === 0
      );
    });
    if (missing.length > 0) {
      return { error: 'Please complete every onboarding field.' };
    }

    await upsertProfile(supabase, {
      ...payload,
      onboardingCompletedAt: new Date().toISOString(),
    });
    await createOrUpdateLearningPlan(supabase);
  } catch (error: unknown) {
    return {
      error:
        error instanceof Error
          ? error.message
          : 'Unable to save onboarding. Please try again.',
    };
  }

  revalidatePath('/[locale]/(aitalk)', 'layout');
  revalidatePath(withLocale(AITALK_APP_HOME, locale));
  redirect(withLocale(AITALK_APP_HOME, locale));
}

export async function changeCourseLevelAction(
  language: string,
  level: string
): Promise<'unavailable' | 'failed'> {
  const locale = await getLocale();
  try {
    const supabase = await createAitalkServerClient();
    const result = await changeCourseLevel(supabase, language, level);
    if (result === 'unavailable') return result;
  } catch {
    return 'failed';
  }
  revalidatePath('/[locale]/(aitalk)', 'layout');
  for (const path of ['/lessons', '/app', '/me', '/practice']) {
    revalidatePath(withLocale(path, locale));
  }
  redirect(withLocale('/lessons', locale));
}

export async function startLessonAction(
  locale: string,
  lessonId: number,
  planId?: number | null,
  practice = false
) {
  const supabase = await createAitalkServerClient();
  const progress = await startLessonProgress(
    supabase,
    lessonId,
    planId,
    'select'
  );
  if (progress?.status !== 'completed') {
    for (const path of [
      '/app',
      '/lessons',
      '/practice',
      `/lessons/${lessonId}`,
    ]) {
      revalidatePath(withLocale(path, locale));
    }
  }
  redirect(
    withLocale(
      practice ? `/practice?lesson=${lessonId}` : `/lessons/${lessonId}`,
      locale
    )
  );
}

export async function signOutAction(locale: string) {
  const supabase = await createAitalkServerClient();
  await supabase.auth.signOut();
  redirect(withLocale(AITALK_LOGIN_PATH, locale));
}

export async function askTutorAction(input: TutorInput): Promise<TutorResult> {
  const supabase = await createAitalkServerClient();
  const text = typeof input.text === 'string' ? input.text.trim() : '';
  if (!text && !input.autoSend)
    return { error: 'Please enter a sentence first.' };
  const prepared = await prepareTutorTurn(
    supabase,
    await requireUser(supabase),
    input
  );
  if ('error' in prepared) return prepared;
  const result = await prepared.reply(text);
  if (result.completion && input.lessonId)
    invalidatePractice(input.lessonId, input.locale);
  return result;
}

function invalidatePractice(lessonId: number, locale?: string) {
  const language = locale === 'zh' ? 'zh' : 'en';
  revalidatePath(withLocale('/lessons', language));
  revalidatePath(withLocale(`/lessons/${lessonId}`, language));
  revalidatePath(withLocale('/app', language));
}

// Streaming voice turns finish outside the Server Action response. Invalidate
// the learner's navigation cache only when a report was actually committed.
export async function refreshCompletedLessonAction(
  lessonId: number,
  locale: string
) {
  if (!Number.isSafeInteger(lessonId) || lessonId < 1) return;
  const progress = await getLessonProgress(
    await createAitalkServerClient(),
    lessonId
  );
  if (progress?.status === 'completed') invalidatePractice(lessonId, locale);
}

export async function textSpeechAction(input: {
  text: string;
  name?: string;
  lang?: string;
  style?: string;
}) {
  const supabase = await createAitalkServerClient();
  const text = typeof input.text === 'string' ? input.text.trim() : '';
  if (!text) return { error: 'Text is required.' };

  const lang = input.lang || 'en-US';
  const name = resolveAitalkVoiceName(lang, input.name);
  const data = await getTextSpeech(supabase, {
    text,
    rate: 1,
    name,
    lang,
    style: resolveAitalkSpeechStyle(name, input.style || 'chat'),
  });

  return { data };
}

export async function ensureOnboardingOrRedirect(locale: string) {
  redirect(withLocale(AITALK_ONBOARDING_PATH, locale));
}

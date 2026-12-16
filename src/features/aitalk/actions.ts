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
  getLessonPracticeConfig,
  getProfile,
  getTextSpeech,
  getTutorLessonContext,
  invokeCourseTutorAgent,
  startLessonProgress,
  upsertProfile,
} from './data';
import { normalizeLearningLevel } from './lib/course-plan';
import { normalizeTopicKey, sanitizeTopicText } from './lib/free-talk-topics';
import { isQuotaExceeded } from './lib/membership';
import { withLocale } from './lib/paths';
import { resolveAitalkSpeechStyle, resolveAitalkVoiceName } from './lib/tts';
import { resolveTutorMode, saveTutorCompletion } from './lib/tutor-completion';
import { commitTrustedCourseCompletion } from './supabase/complete-course';
import { createAitalkServerClient } from './supabase/server';
import type { ConversationMode, OnboardingInput } from './types';

const WINDOWS_1252_REVERSE_MAP: Record<number, number> = {
  0x20ac: 0x80,
  0x201a: 0x82,
  0x0192: 0x83,
  0x201e: 0x84,
  0x2026: 0x85,
  0x2020: 0x86,
  0x2021: 0x87,
  0x02c6: 0x88,
  0x2030: 0x89,
  0x0160: 0x8a,
  0x2039: 0x8b,
  0x0152: 0x8c,
  0x017d: 0x8e,
  0x2018: 0x91,
  0x2019: 0x92,
  0x201c: 0x93,
  0x201d: 0x94,
  0x2022: 0x95,
  0x2013: 0x96,
  0x2014: 0x97,
  0x02dc: 0x98,
  0x2122: 0x99,
  0x0161: 0x9a,
  0x203a: 0x9b,
  0x0153: 0x9c,
  0x017e: 0x9e,
  0x0178: 0x9f,
};

const MOJIBAKE_PATTERN =
  /(?:[ÃÂâ][\u0080-\u00ff\u20ac\u2018-\u201d\u2026]|[äåæçèé][\u0080-\u00ff\u20ac\u2018-\u201d])/;

function repairMojibake(value: string) {
  if (!MOJIBAKE_PATTERN.test(value)) return value;

  const bytes: number[] = [];
  for (const char of value) {
    const codePoint = char.codePointAt(0);
    if (codePoint === undefined) return value;
    if (codePoint <= 0xff) {
      bytes.push(codePoint);
      continue;
    }

    const mapped = WINDOWS_1252_REVERSE_MAP[codePoint];
    if (mapped === undefined) return value;
    bytes.push(mapped);
  }

  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(
      new Uint8Array(bytes)
    );
  } catch {
    return value;
  }
}

function normalizeTutorPayload<T>(value: T): T {
  if (typeof value === 'string') {
    return repairMojibake(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeTutorPayload(item)) as T;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        normalizeTutorPayload(item),
      ])
    ) as T;
  }
  return value;
}

function getStringAtPath(value: unknown, path: string[]) {
  let current = value;
  for (const key of path) {
    if (!current || typeof current !== 'object' || !(key in current)) {
      return '';
    }
    current = (current as Record<string, unknown>)[key];
  }
  return typeof current === 'string' ? current.trim() : '';
}

function resolveTutorReply(data: unknown) {
  const paths = [
    ['assistant_message'],
    ['assistantMessage'],
    ['assistant', 'message'],
    ['response', 'assistant_message'],
    ['data', 'assistant_message'],
    ['message'],
    ['reply'],
    ['text'],
    ['content'],
    ['main_reply'],
    ['spoken_text'],
    ['data'],
  ];

  for (const path of paths) {
    const value = getStringAtPath(data, path);
    if (value) return value;
  }

  return '';
}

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

export async function askTutorAction(input: {
  autoSend?: boolean;
  chatTopic?: string;
  conversationMode?: ConversationMode;
  learnLanguage?: string;
  learnerLevel?: number | string;
  lessonCompleted?: boolean;
  lessonId?: number;
  lessonMode?: string;
  nativeLanguage?: string;
  planId?: number;
  requiredTurns?: number;
  successCriteria?: string[];
  teacherName?: string;
  text: string;
  topicContext?: string;
  topicKey?: string;
  topicTitle?: string;
  locale?: string;
  messages?: Array<{ role: string; content: string }>;
}) {
  const supabase = await createAitalkServerClient();
  const text = typeof input.text === 'string' ? input.text.trim() : '';
  if (!text && !input.autoSend) {
    return { error: 'Please enter a sentence first.' };
  }

  let conversationMode = resolveTutorMode(input.conversationMode, false);
  let learnerLevel: number;
  let lessonId: number | undefined;
  let planId: number | undefined;
  let lessonCompleted = false;
  let practiceConfig = { requiredTurns: 4, successCriteria: [] as string[] };
  if (conversationMode !== 'topic_free') {
    if (
      !input.lessonId ||
      !Number.isSafeInteger(input.lessonId) ||
      input.lessonId < 1
    ) {
      return { error: 'Please select a valid lesson.' };
    }
    lessonId = input.lessonId;
    const { profile, lesson, progress, steps, resolvePlan } =
      await getTutorLessonContext(supabase, lessonId);
    if (!lesson || (lesson.status != null && lesson.status !== 1)) {
      return { error: 'Lesson not found.' };
    }
    learnerLevel = normalizeLearningLevel(profile?.level_language);
    lessonCompleted = progress?.status === 'completed';
    conversationMode = resolveTutorMode(conversationMode, lessonCompleted);
    practiceConfig = getLessonPracticeConfig(steps);
    if (conversationMode === 'guided') {
      if (
        input.planId !== undefined &&
        (!Number.isSafeInteger(input.planId) || input.planId < 1)
      ) {
        return { error: 'Invalid learning plan.' };
      }
      planId = (await resolvePlan(input.planId)) ?? undefined;
      if (!planId) {
        return { error: 'Lesson is not in your learning plan.' };
      }
    }
  } else {
    const profile = await getProfile(supabase);
    learnerLevel = normalizeLearningLevel(profile?.level_language);
  }
  const messages = (Array.isArray(input.messages) ? input.messages : [])
    .filter(
      (message) =>
        Boolean(message) &&
        (message.role === 'user' || message.role === 'assistant') &&
        typeof message.content === 'string'
    )
    .slice(-100)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, 4000),
    }));

  const data = await invokeCourseTutorAgent(supabase, {
    learn_language: input.learnLanguage,
    learner_level: learnerLevel,
    lesson_id: lessonId,
    native_language: input.nativeLanguage,
    plan_id: planId,
    teacher_name: input.teacherName,
    chat_topic: input.chatTopic,
    lesson_completed: lessonCompleted,
    lesson_mode:
      conversationMode === 'guided' || conversationMode === 'review'
        ? 'guided_practice'
        : conversationMode === 'completed_lesson_free'
          ? 'free_practice_after_complete'
          : 'free_practice',
    conversation_mode: conversationMode,
    topic_key: normalizeTopicKey(input.topicKey) || undefined,
    topic_title: sanitizeTopicText(input.topicTitle, 80) || undefined,
    topic_context: sanitizeTopicText(input.topicContext, 800) || undefined,
    required_turns: practiceConfig.requiredTurns,
    success_criteria: practiceConfig.successCriteria,
    auto_send: input.autoSend ?? false,
    labels: {
      hint: 'Hint',
      you_can_say: 'You can say',
    },
    message: text,
    messages,
    source: 'web',
  });

  const normalizedData = normalizeTutorPayload(data);
  const reply = resolveTutorReply(normalizedData);
  if (isQuotaExceeded(normalizedData) || isQuotaExceeded(reply))
    return {
      code: 'quota' as const,
      error:
        input.locale === 'zh'
          ? '本次请求的可用额度已用完。'
          : 'No credits left for this request.',
    };
  if (
    !reply ||
    (typeof normalizedData === 'object' &&
      normalizedData &&
      'error' in normalizedData &&
      normalizedData.error)
  )
    return {
      error:
        input.locale === 'zh'
          ? '导师暂时无法回复，请重试。'
          : 'The tutor is unavailable. Please try again.',
    };

  let completionError: string | undefined;
  const completion = await saveTutorCompletion(
    {
      mode: conversationMode,
      autoSend: Boolean(input.autoSend),
      raw: normalizedData,
      criteria: practiceConfig.successCriteria,
    },
    {
      commit: async (report) => {
        if (!lessonId || !planId) {
          throw new Error('Trusted course completion requires an owned plan');
        }
        return commitTrustedCourseCompletion(supabase, {
          lessonId,
          planId,
          report,
          transcript: JSON.stringify([
            ...messages,
            { role: 'assistant', content: reply },
          ]),
        });
      },
    }
  ).catch(() => {
    completionError =
      'Your tutor replied, but lesson progress could not be saved. Please try again.';
    return null;
  });
  if (completion) {
    revalidatePath(withLocale('/lessons', input.locale || 'en'));
    revalidatePath(withLocale(`/lessons/${lessonId}`, input.locale || 'en'));
    revalidatePath(withLocale('/app', input.locale || 'en'));
  }
  return { reply, raw: normalizedData, completion, completionError };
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

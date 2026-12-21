import { cache } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';

import {
  DEFAULT_DAILY_MINUTES,
  DEFAULT_LEARN_LANGUAGE,
  DEFAULT_NATIVE_LANGUAGE,
  LEVEL_OPTIONS,
} from './constants';
import {
  buildMissingPlanItems,
  chooseCurrentLessonId,
  chooseOwnedActivePlanId,
  filterPlanItemsForLessons,
  getNextSegmentLessonId,
  levelPlanOrder,
} from './lib/course-plan';
import { isQuotaExceeded, quotaResponse } from './lib/membership';
import type { PreparedAgent } from './lib/prepared-agent';
import type { StudyDay } from './lib/study-calendar';
import { wordColumns, type SavedItem } from './lib/study-tools';
import { readAgentResult, type TutorLineHandler } from './lib/voice-turn';
import type {
  ActiveLearningPlan,
  AitalkLanguage,
  AitalkProfile,
  AitalkTeacher,
  AitalkUsage,
  CourseLessonI18n,
  CourseLessonStep,
  CourseLessonStepI18n,
  JsonRecord,
  LessonAttempt,
  LessonListDetail,
  LessonPracticeConfig,
  OnboardingInput,
  TopicExercise,
  TutorPracticeReport,
  UserLearningPlan,
  UserLearningPlanItem,
  UserLessonProgress,
} from './types';

type Client = SupabaseClient;

function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

function first<T>(value: T[] | null | undefined): T | null {
  return value && value.length > 0 ? value[0] : null;
}

function asRecord(value: unknown) {
  return value && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};
}

function readNumberFromRecords(keys: string[], records: unknown[]) {
  for (const recordValue of records) {
    const record = asRecord(recordValue);
    for (const key of keys) {
      const value = record[key];
      if (typeof value === 'number' && Number.isFinite(value)) return value;
      if (typeof value === 'string') {
        const parsed = Number.parseInt(value, 10);
        if (Number.isFinite(parsed)) return parsed;
      }
    }
  }
  return null;
}

function readStringListFromRecords(keys: string[], records: unknown[]) {
  const values: string[] = [];
  for (const recordValue of records) {
    const record = asRecord(recordValue);
    for (const key of keys) {
      const value = record[key];
      if (Array.isArray(value)) {
        values.push(
          ...value.map((item) => String(item || '').trim()).filter(Boolean)
        );
      } else if (typeof value === 'string' && value.trim()) {
        values.push(value.trim());
      }
    }
  }
  return Array.from(new Set(values));
}

function textEqual(a: string | null | undefined, b: string | null | undefined) {
  if (!a || !b) return false;
  return a.toLowerCase() === b.toLowerCase();
}

function lessonLevel(lesson: LessonListDetail) {
  return lesson.level_id ?? lesson.levelId ?? null;
}

function lessonGoal(lesson: LessonListDetail) {
  return lesson.goal_type ?? lesson.goalType ?? null;
}

function lessonFocus(lesson: LessonListDetail) {
  return lesson.focus_type ?? lesson.focusType ?? null;
}

function lessonSort(lesson: LessonListDetail) {
  return lesson.sort_order ?? lesson.sortOrder ?? lesson.id;
}

function scoreLesson(
  lesson: LessonListDetail,
  {
    learnLanguage,
    nativeLanguage,
    level,
    goal,
    focus,
  }: {
    learnLanguage: string;
    nativeLanguage?: string | null;
    level?: number | null;
    goal?: string | null;
    focus?: string | null;
  }
) {
  let score = 0;
  if (textEqual(lesson.language, learnLanguage)) score += 40;
  if (nativeLanguage && textEqual(lesson.native_language, nativeLanguage)) {
    score += 10;
  }
  if (level != null && lessonLevel(lesson) === level) score += 20;
  if (goal && textEqual(lessonGoal(lesson), goal)) score += 25;
  if (focus && textEqual(lessonFocus(lesson), focus)) score += 15;
  if (lessonSort(lesson) != null) score += 5;
  return score;
}

export function displayLessonTitle(
  lesson: LessonListDetail | null,
  i18n?: CourseLessonI18n | null
) {
  if (!lesson) return 'Today practice';
  return (
    i18n?.title ||
    lesson.lesson_name ||
    lesson.title ||
    lesson.name ||
    lesson.subtitle ||
    `Lesson ${lesson.id}`
  );
}

export function displayLessonSubtitle(
  lesson: LessonListDetail | null,
  i18n?: CourseLessonI18n | null
) {
  if (!lesson) return 'Start a short speaking session with your AI tutor.';
  return (
    i18n?.subtitle ||
    lesson.lesson_subtitle ||
    lesson.subtitle ||
    lesson.description ||
    lesson.content ||
    'Practice useful phrases and build speaking confidence.'
  );
}

export function getLessonPracticeConfig(
  steps: CourseLessonStep[]
): LessonPracticeConfig {
  const roleplayStep =
    steps.find((step) => {
      const type = (step.step_type || step.type || '').toLowerCase();
      return type === 'roleplay';
    }) ?? null;

  const requiredTurns =
    readNumberFromRecords(
      ['required_turns', 'requiredTurns', 'turns'],
      [roleplayStep?.content, roleplayStep?.scoring_rubric]
    ) ?? 4;
  const successCriteria = readStringListFromRecords(
    ['success_criteria', 'successCriteria', 'criteria'],
    [roleplayStep?.content, roleplayStep?.scoring_rubric]
  );

  return {
    requiredTurns: Math.min(6, Math.max(4, requiredTurns)),
    successCriteria,
  };
}

export function displayTopicTitle(topic: TopicExercise | null) {
  if (!topic) return 'Topic practice';
  return topic.title || topic.name || `Topic ${topic.id}`;
}

export function displayTopicPrompt(topic: TopicExercise | null) {
  if (!topic) {
    return 'Open this prompt in practice and answer out loud.';
  }
  return (
    topic.desc ||
    topic.description ||
    topic.content ||
    'Open this prompt in practice and answer out loud.'
  );
}

export function buildTopicTutorPrompt(topic: TopicExercise | null) {
  if (!topic) {
    return 'Open this prompt in practice and answer out loud.';
  }

  const lines = [
    topic.desc ||
      topic.description ||
      topic.content ||
      displayTopicTitle(topic),
    topic.sub_title || topic.subTitle
      ? `Topic subtitle: ${topic.sub_title || topic.subTitle}`
      : '',
    topic.continue_desc || topic.continueDesc
      ? `Continue the conversation with: ${topic.continue_desc || topic.continueDesc}`
      : '',
    topic.tip_learn || topic.tipLearn
      ? `Target-language tip: ${topic.tip_learn || topic.tipLearn}`
      : '',
    topic.tip_native || topic.tipNative
      ? `Native-language tip: ${topic.tip_native || topic.tipNative}`
      : '',
    topic.learn_words || topic.learnWords
      ? `Useful words: ${topic.learn_words || topic.learnWords}`
      : '',
    topic.learn_sentences || topic.learnSentences
      ? `Useful sentences: ${topic.learn_sentences || topic.learnSentences}`
      : '',
  ];

  return lines.filter(Boolean).join('\n');
}

export function getProfileCompleteness(profile: AitalkProfile | null) {
  if (!profile) return false;
  return Boolean(
    profile.native_language &&
      profile.learn_language &&
      profile.level_language &&
      profile.learning_goal &&
      profile.learning_focus &&
      profile.daily_study_minutes &&
      profile.nick_name &&
      profile.learning_plan_created
  );
}

export const requireUser = cache(async function requireUser(supabase: Client) {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new Error('Authentication required');
  }

  return user;
});

export async function getProfile(supabase: Client) {
  return readProfile(supabase, (await requireUser(supabase)).id);
}

export async function readProfile(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from('profile')
    .select('*')
    .eq('user_id', userId)
    .limit(1);

  if (error) throw error;
  return first(asArray<AitalkProfile>(data));
}

// Only share reads within a server render. Mutations still call getProfile
// directly, so onboarding and settings can read back a just-saved profile.
export const getPageProfile = cache(getProfile);

export async function upsertProfile(
  supabase: Client,
  input: Partial<OnboardingInput> & {
    learningPlanCreated?: boolean;
    onboardingCompletedAt?: string;
  }
) {
  const user = await requireUser(supabase);
  const current = await getProfile(supabase).catch(() => null);
  const now = new Date().toISOString();
  const payload: Record<string, unknown> = {
    user_id: user.id,
    updated_at: now,
  };

  const entries: [keyof OnboardingInput, string][] = [
    ['nativeLanguage', 'native_language'],
    ['nativeLanguageCode', 'native_language_code'],
    ['learnLanguage', 'learn_language'],
    ['learnLanguageCode', 'learn_language_code'],
    ['levelLanguage', 'level_language'],
    ['learningGoal', 'learning_goal'],
    ['learningFocus', 'learning_focus'],
    ['dailyStudyMinutes', 'daily_study_minutes'],
    ['nickName', 'nick_name'],
  ];

  for (const [source, target] of entries) {
    const value = input[source];
    if (value !== undefined && value !== null && String(value).length > 0) {
      payload[target] = value;
    }
  }

  if (input.learningPlanCreated !== undefined) {
    payload.learning_plan_created = input.learningPlanCreated;
  } else if (current?.learning_plan_created !== undefined) {
    payload.learning_plan_created = current.learning_plan_created;
  }

  if (input.onboardingCompletedAt) {
    payload.onboarding_completed_at = input.onboardingCompletedAt;
  } else if (current?.onboarding_completed_at) {
    payload.onboarding_completed_at = current.onboarding_completed_at;
  }

  const { data, error } = await supabase
    .from('profile')
    .upsert(payload, { onConflict: 'user_id' })
    .select();

  if (error) throw error;
  return first(asArray<AitalkProfile>(data));
}

export async function getLanguages(supabase: Client) {
  const { data, error } = await supabase.from('languages').select('*');
  if (error) throw error;
  return asArray<AitalkLanguage>(data).sort((a, b) => {
    const sortA = a.sort ?? a.id ?? 0;
    const sortB = b.sort ?? b.id ?? 0;
    return sortA - sortB;
  });
}

export async function getTeachers(supabase: Client, learnLanguage?: string) {
  let query = supabase.from('teacher').select('*');
  if (learnLanguage) {
    query = query.eq('language', learnLanguage);
  }
  const { data, error } = await query;
  if (error) throw error;

  return asArray<AitalkTeacher>(data).sort((a, b) => {
    const sexA = Number(a.sex ?? 0);
    const sexB = Number(b.sex ?? 0);
    const indexA = Number(a.index ?? 0);
    const indexB = Number(b.index ?? 0);
    if (sexA !== sexB) return sexA - sexB;
    return indexA - indexB;
  });
}

export async function getTopicExercises(
  supabase: Client,
  nativeLanguage?: string | null
) {
  const language = nativeLanguage || DEFAULT_NATIVE_LANGUAGE;
  let { data, error } = await supabase
    .from('topic_exercise_list')
    .select('*')
    .eq('status', 1)
    .eq('native_language', language);

  if (error) throw error;

  if (asArray(data).length === 0 && language !== DEFAULT_NATIVE_LANGUAGE) {
    const fallback = await supabase
      .from('topic_exercise_list')
      .select('*')
      .eq('status', 1)
      .eq('native_language', DEFAULT_NATIVE_LANGUAGE);
    data = fallback.data;
    error = fallback.error;
    if (error) throw error;
  }

  return asArray<TopicExercise>(data);
}

export async function getTopicExerciseById(supabase: Client, topicId: number) {
  const { data, error } = await supabase
    .from('topic_exercise_list')
    .select('*')
    .eq('id', topicId)
    .eq('status', 1)
    .limit(1);

  if (error) throw error;
  return first(asArray<TopicExercise>(data));
}

export async function getLessons(
  supabase: Client,
  language?: string | null,
  level?: number
) {
  let query = supabase.from('lesson_list_detail').select('*');
  if (language) {
    query = query.eq('language', language);
  }
  if (level !== undefined) query = query.eq('level_id', level);
  const { data, error } = await query;
  if (error) throw error;
  return asArray<LessonListDetail>(data);
}

export async function changeCourseLevel(
  supabase: Client,
  language: string,
  level: string
) {
  if (!LEVEL_OPTIONS.some((option) => option.value === level)) {
    throw new Error('Invalid course level');
  }
  const profile = await getProfile(supabase);
  if (
    !profile ||
    !getProfileCompleteness(profile) ||
    profile.learn_language !== language
  ) {
    throw new Error('Learning profile changed');
  }
  if (profile.level_language === level) return 'saved';

  // Never switch to the recommendation fallback for a different language or level.
  const { data: lessons, error } = await supabase
    .from('lesson_list_detail')
    .select('id')
    .eq('language', language)
    .eq('level_id', Number(level))
    .eq('status', 1)
    .limit(1);
  if (error) throw error;
  if (!lessons?.length) return 'unavailable';

  // Opening /lessons reconciles the plan and resumes existing items. Running
  // onboarding here would start the first lesson and move the user's cursor.
  const result = await supabase
    .from('profile')
    .update({ level_language: level, updated_at: new Date().toISOString() })
    .eq('user_id', profile.user_id)
    .eq('learn_language', language)
    .eq('level_language', profile.level_language)
    .select('level_language')
    .single();
  if (result.error) throw result.error;
  return 'saved';
}

export async function getRecommendedLessons(
  supabase: Client,
  profile: AitalkProfile | null,
  limit = 20
) {
  const learnLanguage = profile?.learn_language || DEFAULT_LEARN_LANGUAGE;
  const nativeLanguage =
    profile?.native_language || profile?.native_language_code || null;
  const level = profile?.level_language
    ? Number.parseInt(profile.level_language, 10)
    : null;
  const goal = profile?.learning_goal || 'conversation';
  const focus = profile?.learning_focus || 'confidence';

  // The common case only needs one level. Keep the existing fallback for
  // languages with sparse or retired curricula.
  let lessons =
    level && Number.isInteger(level)
      ? await getLessons(supabase, learnLanguage, level)
      : [];
  if (!lessons.some((lesson) => lesson.status == null || lesson.status === 1))
    lessons = await getLessons(supabase, learnLanguage);
  if (lessons.length === 0) {
    lessons = await getLessons(supabase);
  }

  const activeLessons = lessons.filter(
    (lesson) => lesson.status == null || lesson.status === 1
  );
  const levelLessons =
    level == null
      ? []
      : activeLessons.filter((lesson) => lessonLevel(lesson) === level);
  const candidateLessons =
    levelLessons.length > 0 ? levelLessons : activeLessons;

  const ranked = [...candidateLessons].sort((a, b) => {
    const scoreA = scoreLesson(a, {
      learnLanguage,
      nativeLanguage,
      level,
      goal,
      focus,
    });
    const scoreB = scoreLesson(b, {
      learnLanguage,
      nativeLanguage,
      level,
      goal,
      focus,
    });
    if (scoreA !== scoreB) return scoreB - scoreA;
    return lessonSort(a) - lessonSort(b);
  });

  return ranked.slice(0, limit);
}

export async function getLessonById(supabase: Client, lessonId: number) {
  const { data, error } = await supabase
    .from('lesson_list_detail')
    .select('*')
    .eq('id', lessonId)
    .limit(1);
  if (error) throw error;
  return first(asArray<LessonListDetail>(data));
}

export async function getLessonI18n(
  supabase: Client,
  lessonId: number,
  profile: AitalkProfile | null
) {
  const nativeLanguage =
    profile?.native_language || profile?.native_language_code || null;
  if (!nativeLanguage) return null;
  const { data, error } = await supabase
    .from('course_lesson_i18n')
    .select('*')
    .eq('lesson_id', lessonId)
    .eq('native_language', nativeLanguage)
    .limit(1);
  if (error) throw error;
  return first(asArray<CourseLessonI18n>(data));
}

export async function getCourseTranslations(
  supabase: Client,
  lessonIds: number[],
  profile: AitalkProfile | null
) {
  const language = profile?.native_language || profile?.native_language_code;
  if (!language || lessonIds.length === 0)
    return {} as Record<number, CourseLessonI18n>;
  const { data, error } = await supabase
    .from('course_lesson_i18n')
    .select('*')
    .in('lesson_id', lessonIds)
    .eq('native_language', language);
  if (error) throw error;
  return Object.fromEntries(
    asArray<CourseLessonI18n>(data).map((row) => [row.lesson_id, row])
  );
}

export async function getLessonSteps(supabase: Client, lessonId: number) {
  const { data, error } = await supabase
    .from('course_lesson_steps')
    .select('*')
    .eq('lesson_id', lessonId)
    .eq('status', 1)
    .order('step_order', { ascending: true });
  if (error) throw error;
  return asArray<CourseLessonStep>(data);
}

export async function getLessonStepI18nMap(
  supabase: Client,
  steps: CourseLessonStep[],
  profile: AitalkProfile | null
) {
  const nativeLanguage =
    profile?.native_language || profile?.native_language_code || null;
  if (!nativeLanguage || steps.length === 0)
    return new Map<number, CourseLessonStepI18n>();

  const { data, error } = await supabase
    .from('course_lesson_step_i18n')
    .select('*')
    .in(
      'step_id',
      steps.map((step) => step.id)
    )
    .eq('native_language', nativeLanguage);
  if (error) throw error;

  return new Map(
    asArray<CourseLessonStepI18n>(data).map((row) => [row.step_id, row])
  );
}

export async function getLearningPlanItems(
  supabase: Client,
  planId: number,
  lessons?: LessonListDetail[]
) {
  if (lessons?.length === 0) return [];
  const user = await requireUser(supabase);
  // Reuse the catalog rows already loaded for the current level.
  let query = supabase
    .from('user_learning_plan_items')
    .select(lessons ? '*' : '*, lesson_list_detail(*)')
    .eq('user_id', user.id)
    .eq('plan_id', planId);
  if (lessons)
    query = query.in(
      'lesson_id',
      lessons.map(({ id }) => id)
    );
  const { data, error } = await query.order('plan_order', { ascending: true });
  if (error) throw error;
  const items = asArray<UserLearningPlanItem>(data);
  if (!lessons) return items;
  const catalog = new Map(lessons.map((lesson) => [lesson.id, lesson]));
  return items.map((item) => ({
    ...item,
    lesson_list_detail: catalog.get(item.lesson_id),
  }));
}

// React's render cache doesn't deduplicate auth calls inside server actions.
// Scope the verified identity to this turn, including the optional plan read.
// Voice preparation only needs the current level. Do not fetch the
// learner's full profile for every pending socket and standby.
export async function readTutorLevel(supabase: Client, userId: string) {
  const { data, error } = await supabase
    .from('profile')
    .select('level_language')
    .eq('user_id', userId)
    .limit(1);
  if (error) throw error;
  return first(asArray<Pick<AitalkProfile, 'level_language'>>(data));
}

export async function getTutorLessonContext(
  supabase: Client,
  lessonId: number,
  options?: {
    verifiedUser: Awaited<ReturnType<typeof requireUser>>;
    guided: boolean;
  }
) {
  const user = options?.verifiedUser ?? (await requireUser(supabase));
  function readPlans() {
    return Promise.all([
      supabase
        .from('user_learning_plan_items')
        .select('plan_id')
        .eq('user_id', user.id)
        .eq('lesson_id', lessonId),
      supabase
        .from('user_learning_plans')
        .select('id,language,level')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .order('updated_at', { ascending: false })
        .order('id', { ascending: false }),
    ]);
  }
  // Start both ownership checks in the same round trip as the lesson.
  const planRows = options?.guided ? readPlans() : undefined;
  const [profile, lesson, progress, steps] = await Promise.all([
    readTutorLevel(supabase, user.id),
    getLessonById(supabase, lessonId),
    readLessonProgress(supabase, user.id, lessonId),
    getLessonSteps(supabase, lessonId),
    planRows,
  ]);
  return {
    profile,
    lesson,
    progress,
    steps,
    async resolvePlan(requestedPlanId?: number) {
      if (!lesson) return null;
      const [items, plans] = await (planRows ?? readPlans());
      if (items.error) throw items.error;
      if (plans.error) throw plans.error;
      const ids = new Set(
        asArray<{ plan_id: number }>(items.data)
          .map((item) => item.plan_id)
          .filter((id) => Number.isSafeInteger(id) && id > 0)
      );
      return chooseOwnedActivePlanId(
        asArray<Pick<UserLearningPlan, 'id' | 'language' | 'level'>>(
          plans.data
        ).filter((plan) => ids.has(plan.id)),
        requestedPlanId,
        lesson.language,
        lesson.level_id ?? lesson.levelId
      );
    },
  };
}

export async function createLearningPlanItems(
  supabase: Client,
  planId: number,
  lessons: LessonListDetail[]
) {
  const user = await requireUser(supabase);
  if (lessons.length === 0) return [];

  const rows = lessons.map((lesson, index) => ({
    plan_id: planId,
    user_id: user.id,
    lesson_id: lesson.id,
    plan_order: levelPlanOrder(
      lessonLevel(lesson),
      lesson.sort_order ?? lesson.sortOrder ?? index + 1
    ),
    status: 'not_started',
    started_at: null,
  }));

  const { error } = await supabase
    .from('user_learning_plan_items')
    .upsert(rows, {
      onConflict: 'plan_id,lesson_id',
      ignoreDuplicates: true,
    });
  if (error) throw error;
  return getLearningPlanItems(supabase, planId);
}

export async function getLessonProgress(supabase: Client, lessonId: number) {
  return readLessonProgress(
    supabase,
    (await requireUser(supabase)).id,
    lessonId
  );
}

async function readLessonProgress(
  supabase: Client,
  userId: string,
  lessonId: number
) {
  const { data, error } = await supabase
    .from('user_lesson_progress')
    .select('*')
    .eq('user_id', userId)
    .eq('lesson_id', lessonId)
    .limit(1);
  if (error) throw error;
  return first(asArray<UserLessonProgress>(data));
}

export const getPageProgress = cache(getLessonProgress);

export async function getLatestLessonAttempt(
  supabase: Client,
  lessonId: number
) {
  const user = await requireUser(supabase);
  const { data, error } = await supabase
    .from('lesson_attempts')
    .select('*')
    .eq('user_id', user.id)
    .eq('lesson_id', lessonId)
    .order('created_at', { ascending: false })
    .limit(1);
  if (error) throw error;
  return first(asArray<LessonAttempt>(data));
}

export async function insertLessonAttempt(
  supabase: Client,
  input: {
    lessonId: number;
    stepId?: number | null;
    planId?: number | null;
    practiceType: string;
    transcript?: string | null;
    audioUrl?: string | null;
    durationSeconds?: number | null;
    scores?: JsonRecord | null;
    feedback?: TutorPracticeReport | JsonRecord | null;
    metadata?: JsonRecord | null;
  }
) {
  const user = await requireUser(supabase);
  const payload: Record<string, unknown> = {
    user_id: user.id,
    lesson_id: input.lessonId,
    practice_type: input.practiceType,
    transcript: input.transcript ?? null,
    audio_url: input.audioUrl ?? null,
    duration_seconds: input.durationSeconds ?? null,
    scores: input.scores ?? {},
    feedback: input.feedback ?? {},
    metadata: input.metadata ?? {},
  };
  if (input.stepId) payload.step_id = input.stepId;
  if (input.planId) payload.plan_id = input.planId;

  const { data, error } = await supabase
    .from('lesson_attempts')
    .insert(payload)
    .select();
  if (error) throw error;
  return first(asArray<LessonAttempt>(data));
}

export async function startLessonProgress(
  supabase: Client,
  lessonId: number,
  planId?: number | null,
  intent: 'initialize' | 'select' = 'initialize'
) {
  const user = await requireUser(supabase);
  const existing = await readLessonProgress(supabase, user.id, lessonId);
  // A previously completed lesson opens in review without moving the cursor.
  if (intent === 'select' && existing?.status === 'completed') return existing;
  const now = new Date().toISOString();
  const isCompleted = existing?.status === 'completed';
  const currentPercent = existing?.progress_percent ?? 0;
  const payload: Record<string, unknown> = {
    user_id: user.id,
    lesson_id: lessonId,
    status: isCompleted ? 'completed' : 'in_progress',
    progress_percent: isCompleted
      ? 100
      : currentPercent > 10
        ? currentPercent
        : 10,
    started_at: existing?.started_at ?? now,
    last_practiced_at: now,
    updated_at: now,
  };
  if (planId) payload.plan_id = planId;

  const { data, error } = await supabase
    .from('user_lesson_progress')
    .upsert(payload, { onConflict: 'user_id,lesson_id' })
    .select();
  if (error) throw error;

  if (planId && !isCompleted) {
    await Promise.all([
      markLearningPlanItemStarted(supabase, user.id, planId, lessonId),
      intent === 'select'
        ? setPlanCursor(supabase, user.id, planId, lessonId)
        : null,
    ]);
  }

  return first(asArray<UserLessonProgress>(data));
}

export async function completeLessonProgress(
  supabase: Client,
  lessonId: number,
  planId?: number | null,
  options?: {
    score?: number | null;
    countAttempt?: boolean;
  }
) {
  const user = await requireUser(supabase);
  const existing = await getLessonProgress(supabase, lessonId);
  const now = new Date().toISOString();
  const score =
    typeof options?.score === 'number' && Number.isFinite(options.score)
      ? Math.round(Math.min(100, Math.max(0, options.score)))
      : null;
  const payload: Record<string, unknown> = {
    user_id: user.id,
    lesson_id: lessonId,
    status: 'completed',
    progress_percent: 100,
    started_at: existing?.started_at ?? now,
    completed_at: existing?.completed_at ?? now,
    last_practiced_at: now,
    updated_at: now,
  };
  if (planId) payload.plan_id = planId;
  if (score !== null) {
    payload.best_score = Math.max(existing?.best_score ?? 0, score);
  }
  if (options?.countAttempt) {
    payload.attempts_count = (existing?.attempts_count ?? 0) + 1;
  }

  const { data, error } = await supabase
    .from('user_lesson_progress')
    .upsert(payload, { onConflict: 'user_id,lesson_id' })
    .select();
  if (error) throw error;

  if (planId) {
    await markLearningPlanItemCompleted(supabase, planId, lessonId);
    await advanceLearningPlanAfterLesson(supabase, planId, lessonId);
  }

  return first(asArray<UserLessonProgress>(data));
}

async function setPlanCursor(
  supabase: Client,
  userId: string,
  planId: number,
  lessonId: number
) {
  const { error } = await supabase
    .from('user_learning_plans')
    .update({
      current_lesson_id: lessonId,
      updated_at: new Date().toISOString(),
    })
    .eq('id', planId)
    .eq('user_id', userId);
  if (error) throw error;
}

async function markLearningPlanItemStarted(
  supabase: Client,
  userId: string,
  planId: number,
  lessonId: number
) {
  const { data, error } = await supabase
    .from('user_learning_plan_items')
    .select('id,status,started_at')
    .eq('user_id', userId)
    .eq('plan_id', planId)
    .eq('lesson_id', lessonId)
    .limit(1);
  if (error) throw error;
  const item = first(
    asArray<Pick<UserLearningPlanItem, 'id' | 'status' | 'started_at'>>(data)
  );
  if (!item || item.status === 'completed') return;

  const now = new Date().toISOString();
  const updateData: Record<string, unknown> = {
    status: 'in_progress',
    updated_at: now,
  };
  if (!item.started_at) updateData.started_at = now;

  const result = await supabase
    .from('user_learning_plan_items')
    .update(updateData)
    .eq('id', item.id)
    .eq('user_id', userId);
  if (result.error) throw result.error;
}

async function markLearningPlanItemCompleted(
  supabase: Client,
  planId: number,
  lessonId: number
) {
  const user = await requireUser(supabase);
  const { data, error } = await supabase
    .from('user_learning_plan_items')
    .select('id,started_at')
    .eq('user_id', user.id)
    .eq('plan_id', planId)
    .eq('lesson_id', lessonId)
    .limit(1);
  if (error) throw error;
  const item = first(
    asArray<Pick<UserLearningPlanItem, 'id' | 'started_at'>>(data)
  );
  if (!item) return;

  const now = new Date().toISOString();
  const updateData: Record<string, unknown> = {
    status: 'completed',
    completed_at: now,
    updated_at: now,
  };
  if (!item.started_at) updateData.started_at = now;

  const result = await supabase
    .from('user_learning_plan_items')
    .update(updateData)
    .eq('id', item.id)
    .eq('user_id', user.id);
  if (result.error) throw result.error;
}

async function advanceLearningPlanAfterLesson(
  supabase: Client,
  planId: number,
  lessonId: number
) {
  const items = await getLearningPlanItems(supabase, planId);
  const nextLessonId = getNextSegmentLessonId(items, lessonId);
  if (nextLessonId) {
    const user = await requireUser(supabase);
    await setPlanCursor(supabase, user.id, planId, nextLessonId);
  }
}

async function reconcileLearningPlanItems(
  supabase: Client,
  planId: number,
  profile: AitalkProfile | null,
  lessons: LessonListDetail[]
) {
  const existing = await getLearningPlanItems(supabase, planId, lessons);
  const missing = buildMissingPlanItems(
    existing,
    lessons,
    profile?.level_language
  );

  if (!missing.length) return filterPlanItemsForLessons(existing, lessons);
  const user = await requireUser(supabase);
  const { error } = await supabase.from('user_learning_plan_items').upsert(
    missing.map((item) => ({
      ...item,
      plan_id: planId,
      user_id: user.id,
      started_at: null,
      completed_at: null,
    })),
    {
      onConflict: 'plan_id,lesson_id',
      ignoreDuplicates: true,
    }
  );
  if (error) throw error;

  return filterPlanItemsForLessons(
    await getLearningPlanItems(supabase, planId, lessons),
    lessons
  );
}

export async function createOrUpdateLearningPlan(supabase: Client) {
  const profile = await getProfile(supabase);
  const lessons = await getRecommendedLessons(supabase, profile, 20);
  return initializePlan(supabase, profile, lessons, false);
}

async function initializePlan(
  supabase: Client,
  profile: AitalkProfile | null,
  lessons: LessonListDetail[],
  includePath: boolean
) {
  const user = await requireUser(supabase);
  const lesson = lessons[0] ?? null;

  if (!lesson) {
    await upsertProfile(supabase, { learningPlanCreated: true });
    return null;
  }

  const language = profile?.learn_language || DEFAULT_LEARN_LANGUAGE;
  const dailyMinutes =
    profile?.daily_study_minutes ??
    lesson.duration_minutes ??
    lesson.durationMinutes ??
    DEFAULT_DAILY_MINUTES;
  const now = new Date().toISOString();

  const planData = {
    user_id: user.id,
    language,
    native_language: profile?.native_language || profile?.native_language_code,
    goal: profile?.learning_goal || 'conversation',
    focus: profile?.learning_focus || 'confidence',
    level: profile?.level_language || '1',
    daily_minutes: dailyMinutes,
    current_lesson_id: lesson.id,
    status: 'active',
    updated_at: now,
    metadata: {
      source: 'web-onboarding',
      generated_at: now,
    },
  };

  const { data, error } = await supabase
    .from('user_learning_plans')
    .upsert(planData, { onConflict: 'user_id,language' })
    .select();
  if (error) throw error;

  const plan = first(asArray<UserLearningPlan>(data));
  let items: UserLearningPlanItem[] = [];
  if (plan) {
    items = await reconcileLearningPlanItems(
      supabase,
      plan.id,
      profile,
      lessons
    );
  }

  const progress = await startLessonProgress(supabase, lesson.id, plan?.id);
  const translations = includePath
    ? await getCourseTranslations(
        supabase,
        lessons.map((l) => l.id),
        profile
      )
    : undefined;
  const lessonI18n = translations
    ? (translations[lesson.id] ?? null)
    : await getLessonI18n(supabase, lesson.id, profile);
  await upsertProfile(supabase, { learningPlanCreated: true });

  return {
    plan,
    lesson,
    progress,
    items,
    lessonI18n,
    translations,
  } satisfies ActiveLearningPlan;
}

export async function getActiveLearningPlan(
  supabase: Client,
  includePath = false
): Promise<ActiveLearningPlan> {
  const [user, profile] = await Promise.all([
    requireUser(supabase),
    getPageProfile(supabase),
  ]);
  const language = profile?.learn_language || DEFAULT_LEARN_LANGUAGE;
  const [{ data, error }, lessons] = await Promise.all([
    supabase
      .from('user_learning_plans')
      .select('*')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .eq('language', language)
      .order('updated_at', { ascending: false })
      .limit(1),
    getRecommendedLessons(supabase, profile, 20),
  ]);
  if (error) throw error;

  const plan = first(asArray<UserLearningPlan>(data));
  if (!plan) {
    const created = await initializePlan(
      supabase,
      profile,
      lessons,
      includePath
    );
    return (
      created ?? {
        plan: null,
        lesson: null,
        progress: null,
        items: [],
        lessonI18n: null,
      }
    );
  }

  // In the usual case the cursor is valid, so progress and translations
  // can travel alongside the item query. Never reuse another lesson's progress.
  const cursor = lessons.find((l) => l.id === plan.current_lesson_id);
  const [items, translations, cursorProgress, cursorI18n] = await Promise.all([
    reconcileLearningPlanItems(supabase, plan.id, profile, lessons),
    includePath
      ? getCourseTranslations(
          supabase,
          lessons.map((l) => l.id),
          profile
        )
      : undefined,
    cursor ? getPageProgress(supabase, cursor.id) : null,
    cursor && !includePath ? getLessonI18n(supabase, cursor.id, profile) : null,
  ]);
  const currentLessonId = chooseCurrentLessonId(items, plan.current_lesson_id);
  const lesson =
    items.find((item) => item.lesson_id === currentLessonId)
      ?.lesson_list_detail ??
    lessons.find((item) => item.id === currentLessonId) ??
    null;
  const desiredPlan = {
    current_lesson_id: currentLessonId,
    native_language: profile?.native_language ?? plan.native_language,
    level: profile?.level_language ?? plan.level,
    goal: profile?.learning_goal ?? plan.goal,
    focus: profile?.learning_focus ?? plan.focus,
    daily_minutes: profile?.daily_study_minutes ?? plan.daily_minutes,
  };
  const planChanged = Object.entries(desiredPlan).some(
    ([key, value]) => plan[key as keyof UserLearningPlan] !== value
  );
  let activePlan = plan;

  if (planChanged) {
    const { data: updatedData, error: updateError } = await supabase
      .from('user_learning_plans')
      .update({
        ...desiredPlan,
        updated_at: new Date().toISOString(),
      })
      .eq('id', plan.id)
      .eq('user_id', user.id)
      .select();
    if (updateError) throw updateError;
    activePlan = first(asArray<UserLearningPlan>(updatedData)) ?? {
      ...plan,
      ...desiredPlan,
    };
  }

  const [progress, lessonI18n] = await Promise.all([
    lesson && lesson.id !== cursor?.id
      ? getPageProgress(supabase, lesson.id)
      : lesson
        ? cursorProgress
        : null,
    lesson
      ? translations
        ? (translations[lesson.id] ?? null)
        : lesson.id === cursor?.id
          ? cursorI18n
          : getLessonI18n(supabase, lesson.id, profile)
      : null,
  ]);
  return {
    plan: activePlan,
    lesson,
    progress,
    items,
    lessonI18n,
    translations,
  };
}

export function getNextPlanLessonId(
  activePlan: ActiveLearningPlan | null,
  lessonId: number
) {
  return getNextSegmentLessonId(activePlan?.items ?? [], lessonId);
}

async function readPages<T>(
  read: (
    start: number,
    end: number
  ) => PromiseLike<{ data: unknown; error: unknown }>
) {
  const rows: T[] = [];
  const size = 500;
  for (;;) {
    const { data, error } = await read(rows.length, rows.length + size - 1);
    if (error) throw error;
    const page = asArray<T>(data);
    rows.push(...page);
    if (page.length < size) return rows;
  }
}

export async function getCollectList(supabase: Client) {
  const user = await requireUser(supabase);
  const rows = await readPages<SavedItem>((start, end) =>
    supabase
      .from('collect')
      .select(`id,type,language,word:content_id(${wordColumns})`)
      .eq('user_id', user.id)
      .eq('status', 1)
      .order('id', { ascending: false })
      .range(start, end)
  );
  return rows
    .filter(
      (item) =>
        item.word?.word &&
        item.language &&
        ['0', '1'].includes(String(item.type ?? 0))
    )
    .map((item) => ({
      ...item,
      type: String(item.type ?? 0) === '1' ? ('1' as const) : ('0' as const),
    }));
}

export async function getStudyDays(supabase: Client) {
  const user = await requireUser(supabase);
  return readPages<StudyDay>((start, end) =>
    supabase
      .from('statistics')
      .select('date,today_count')
      .eq('user_id', user.id)
      .gt('today_count', 0)
      .order('date', { ascending: false })
      .range(start, end)
  );
}

export async function getStatistics(supabase: Client) {
  const user = await requireUser(supabase);
  const [{ data: today }, { data: total }, days] = await Promise.all([
    supabase.rpc('get_today_times', { userid: user.id }),
    supabase.rpc('get_total_times', { userid: user.id }),
    getStudyDays(supabase).catch(() => null),
  ]);

  return {
    todayTime: String(today ?? '—') || '—',
    totalTime: String(total ?? '—') || '—',
    days,
  };
}

export async function getUsage(supabase: Client) {
  const { data, error } = await supabase.functions.invoke('get-usage', {
    signal: AbortSignal.timeout(8000),
  });
  if (error) throw error;
  return asArray<AitalkUsage>(data);
}

export function tutorAgentUrl() {
  return (
    process.env.COURSE_TUTOR_AGENT_URL ||
    process.env.NEXT_PUBLIC_COURSE_TUTOR_AGENT_URL ||
    'https://agent.aitalk.im/course-tutor-agent'
  );
}

export async function invokeCourseTutorAgent(
  supabase: Client,
  body: Record<string, unknown>,
  onLine?: TutorLineHandler,
  prepared?: PreparedAgent
) {
  const agentUrl = tutorAgentUrl();
  // The authenticated upload is already bound to this turn. Release the
  // confirmed transcript immediately without reacquiring a session lock.
  const inflight = prepared?.(body);
  const session = inflight
    ? null
    : (await supabase.auth.getSession()).data.session;

  if (inflight || (session?.access_token && agentUrl)) {
    const response = await (inflight ??
      fetch(agentUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session!.access_token}`,
          'Content-Type': 'application/json',
          ...(onLine ? { Accept: 'application/x-ndjson' } : {}),
        },
        body: JSON.stringify(body),
      }));
    if (
      response.ok &&
      onLine &&
      response.headers.get('content-type')?.includes('application/x-ndjson')
    ) {
      return readAgentResult(response, onLine);
    }
    const responseText = await response.text();
    const responseData = responseText ? parseJsonOrText(responseText) : null;

    if (response.ok) {
      return responseData;
    }
    if (response.status === 402 || isQuotaExceeded(responseData))
      return { code: '100001' };
    if (inflight || (response.status >= 400 && response.status < 500))
      return { error: true };
  }

  const { data, error } = await supabase.functions.invoke(
    'course-tutor-agent',
    {
      body,
    }
  );
  if (error) {
    if (
      error.context instanceof Response &&
      (await quotaResponse(error.context))
    )
      return { code: '100001' };
    throw error;
  }
  if (typeof data === 'string' && data) {
    return parseJsonOrText(data);
  }
  return data;
}

function parseJsonOrText(value: string) {
  try {
    return JSON.parse(value);
  } catch {
    return { text: value };
  }
}

export async function getTextSpeech(
  supabase: Client,
  body: Record<string, unknown>
) {
  const { data, error } = await supabase.functions.invoke('text-speech', {
    body,
  });
  if (error) throw error;
  return data;
}

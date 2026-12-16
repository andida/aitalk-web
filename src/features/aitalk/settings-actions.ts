'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getLocale } from 'next-intl/server';

import { getLanguages, getProfile, getProfileCompleteness } from './data';
import { settingsPatch, type Settings } from './lib/learning-settings';
import { withLocale } from './lib/paths';
import { createAitalkServerClient } from './supabase/server';
import type { UserLearningPlan } from './types';

export async function saveLearningSettings(
  original: string,
  input: Settings
): Promise<'failed' | 'unavailable'> {
  const locale = await getLocale();
  try {
    const db = await createAitalkServerClient();
    const profile = await getProfile(db);
    if (
      !profile ||
      !getProfileCompleteness(profile) ||
      profile.learn_language !== original
    )
      return 'failed';
    const switching = input.learn !== original;
    const [languages, plan] = await Promise.all([
      switching || input.native !== profile.native_language
        ? getLanguages(db)
        : Promise.resolve([]),
      switching
        ? db
            .from('user_learning_plans')
            .select('language,level,goal,focus,daily_minutes')
            .eq('user_id', profile.user_id)
            .eq('language', input.learn)
            .maybeSingle()
        : null,
    ]);
    if (plan?.error) return 'failed';
    const patch = settingsPatch(
      input,
      profile,
      languages,
      plan?.data as UserLearningPlan | null
    );
    if (switching) {
      const { error, data } = await db
        .from('lesson_list_detail')
        .select('id')
        .eq('language', input.learn)
        .eq('level_id', Number(patch.level_language))
        .eq('status', 1)
        .limit(1);
      if (error) return 'failed';
      if (!data.length) return 'unavailable';
    }
    let save = db
      .from('profile')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('user_id', profile.user_id)
      .eq('learn_language', original);
    if (profile.updated_at) save = save.eq('updated_at', profile.updated_at);
    const { error } = await save.select('user_id').single();
    if (error) return 'failed';
  } catch {
    return 'failed';
  }
  revalidatePath('/[locale]/(aitalk)', 'layout');
  for (const route of ['/me', '/app', '/lessons', '/practice', '/explore'])
    revalidatePath(withLocale(route, locale));
  // The course page reconciles the active plan from the persisted preferences.
  redirect(withLocale('/lessons', locale));
}

export async function readLevelCounts(language: string) {
  const db = await createAitalkServerClient();
  const profile = await getProfile(db);
  if (!profile || profile.learn_language !== language) return null;
  const { data, error } = await db
    .from('user_lesson_progress')
    .select('lesson_id,lesson_list_detail!inner(level_id)')
    .eq('user_id', profile.user_id)
    .eq('lesson_list_detail.language', language)
    .eq('lesson_list_detail.status', 1)
    .eq('status', 'completed');
  if (error) return null;
  const counts: Record<number, number> = {};
  for (const row of data) {
    const lesson = Array.isArray(row.lesson_list_detail)
      ? row.lesson_list_detail[0]
      : row.lesson_list_detail;
    const level = Number(lesson?.level_id);
    if (level >= 1 && level <= 5) counts[level] = (counts[level] || 0) + 1;
  }
  return counts;
}

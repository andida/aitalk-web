import { DAILY_MINUTE_OPTIONS, ONBOARDING_FOCUS } from '../constants';
import type { AitalkLanguage, AitalkProfile, UserLearningPlan } from '../types';

export type Settings = {
  name: string;
  native: string;
  learn: string;
  focus: string;
  minutes: number;
};

export function settingsPatch(
  input: Settings,
  current: AitalkProfile,
  languages: AitalkLanguage[],
  previous?: UserLearningPlan | null
) {
  if (
    typeof input.name !== 'string' ||
    !input.name.trim() ||
    input.name.trim().length > 48 ||
    (input.focus !== current.learning_focus &&
      !ONBOARDING_FOCUS.some((row) => row.value === input.focus)) ||
    (input.minutes !== current.daily_study_minutes &&
      !DAILY_MINUTE_OPTIONS.some((row) => row.value === input.minutes))
  )
    throw Error('Invalid settings');
  const patch: Partial<AitalkProfile> = {
    nick_name: input.name.trim(),
    daily_study_minutes: input.minutes,
    learning_focus: input.focus,
  };
  if (input.native !== current.native_language) {
    const native = languages.find((l) => l.language_name === input.native);
    if (!native?.language_code) throw Error('Unknown native language');
    patch.native_language = native.language_name;
    patch.native_language_code = native.language_code;
  }
  if (input.learn !== current.learn_language) {
    const learn = languages.find((l) => l.language_name === input.learn);
    if (
      !learn?.language_code ||
      (previous && previous.language !== input.learn)
    )
      throw Error('Unknown course');
    patch.learn_language = learn.language_name;
    patch.learn_language_code = learn.language_code;
    patch.level_language =
      previous?.level && /^[1-5]$/.test(previous.level) ? previous.level : '1';
    if (previous?.goal) patch.learning_goal = previous.goal;
    if (previous?.focus && input.focus === current.learning_focus)
      patch.learning_focus = previous.focus;
    if (
      previous?.daily_minutes &&
      input.minutes === current.daily_study_minutes
    )
      patch.daily_study_minutes = previous.daily_minutes;
  }
  return patch;
}

const focusLabels: Record<string, string> = {
  confidence: '表达自信',
  listening: '听力',
  pronunciation: '发音',
  vocabulary: '词汇',
  real_conversation: '真实对话',
  grammar: '口语语法',
};
export function focusLabel(value: string, zh: boolean) {
  const choice = ONBOARDING_FOCUS.find((item) => item.value === value);
  return choice
    ? zh
      ? focusLabels[value] || choice.label
      : choice.label
    : value;
}

import { displayLessonSubtitle, displayLessonTitle } from '../data';
import type { CourseLessonI18n, LessonListDetail } from '../types';
import copy from './course-copy.json';

type Names = Record<string, string>;
const lessons: Record<
  string,
  { icon: string; title: Names; goal: { zh: string; en: string }; unit: string }
> = copy.lessons;
const units: Record<string, Names> = copy.units;

// Imported by server components only. Prefer authored translations over the
// placeholder strings generated when the multilingual courses were seeded.
export function presentLesson(
  lesson: LessonListDetail | null,
  translation: CourseLessonI18n | null | undefined,
  locale: string
) {
  const title = displayLessonTitle(lesson, translation);
  const subtitle = displayLessonSubtitle(lesson, translation);
  const key = lesson?.lesson_key;
  const row = key && Object.hasOwn(lessons, key) ? lessons[key] : null;
  const placeholder = /^\[([^\]]+)\]\s*/;
  const language =
    translation?.native_language ||
    title.match(placeholder)?.[1] ||
    (locale === 'zh' ? 'Chinese' : 'English');
  const goalLanguage =
    language === 'Chinese' || language === 'Cantonese' ? 'zh' : 'en';
  const seeded =
    placeholder.test(title) ||
    (!translation?.title && title.startsWith(lesson?.language + ': '));
  const genericGoal =
    placeholder.test(subtitle) ||
    /in a real speaking scene\.?$/i.test(subtitle);
  return {
    title:
      row && seeded
        ? row.title[language] || row.title.English
        : title.replace(placeholder, ''),
    subtitle:
      row && genericGoal
        ? row.goal[goalLanguage]
        : subtitle.replace(placeholder, ''),
    unit: row ? units[row.unit]?.[language] : undefined,
    icon: row ? '/imgs/aitalk/lessons/lesson-' + row.icon + '.png' : undefined,
  };
}

import type { LessonListDetail, PracticeMessage, PracticeMode } from '../types';
import catalog from './lesson-openings.json';

// Server-side only. Each course key maps the target language to a tutor
// prompt, a learner reply and optional alternatives. New replies are sourced
// from the matching lesson in AITalk iOS CourseExamples.json.
const openings: Record<string, Record<string, string[]>> = catalog;

export function getLessonOpening(
  lesson: LessonListDetail | null,
  mode: PracticeMode,
  learnLanguage?: string | null
): PracticeMessage | undefined {
  if (!lesson?.lesson_key || (mode !== 'guided' && mode !== 'review')) return;
  if (lesson.status != null && lesson.status !== 1) return;
  const language = learnLanguage?.trim().toLowerCase();
  if (!language || language !== lesson.language?.trim().toLowerCase()) return;
  const pair = openings[lesson.lesson_key]?.[language];
  if (!Array.isArray(pair) || !pair[0]?.trim() || !pair[1]?.trim()) return;
  const [content, primary, formal = '', interesting = ''] = pair;
  return {
    role: 'assistant',
    content,
    suggestion: { primary, formal, interesting, hint: '' },
  };
}

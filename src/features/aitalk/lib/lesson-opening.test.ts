import assert from 'node:assert/strict';
import test from 'node:test';

import { getLessonOpening } from './lesson-opening';

const lesson = {
  id: 3004,
  language: 'French',
  lesson_key: 'l1_u01_l01_greetings_and_names',
};

test('the opener is a target-language assistant turn, independent of tutor and learner identities', () => {
  const opening = getLessonOpening(lesson, 'guided', 'French');
  assert.equal(opening?.role, 'assistant');
  assert.equal(opening?.content, 'Bonjour ! Comment tu t’appelles ?');
  assert.match(opening?.suggestion?.primary ?? '', /je m’appelle/);
  assert.equal(
    getLessonOpening(lesson, 'review', 'french')?.content,
    opening.content
  );
});

test('first sessions of both beginner levels have a matching reply for each curriculum language', () => {
  for (const language of [
    'English',
    'French',
    'Spanish',
    'Chinese',
    'Cantonese',
    'German',
    'Japanese',
    'Korean',
    'Vietnamese',
    'Italian',
  ]) {
    for (const lesson_key of [
      lesson.lesson_key,
      'l1_u01_l02_introducing_yourself',
      'l2_u01_l01_shopping_for_essentials',
      'l2_u01_l02_booking_a_table',
    ]) {
      const opening = getLessonOpening(
        { ...lesson, language, lesson_key },
        'guided',
        language
      );
      assert.ok(opening?.content && opening.suggestion?.primary);
      assert.notEqual(opening.content, opening.suggestion.primary);
    }
  }
});

test('no scripted turn for free talk, inactive language or unknown material', () => {
  assert.equal(getLessonOpening(lesson, 'topic_free', 'French'), undefined);
  assert.equal(
    getLessonOpening(lesson, 'completed_lesson_free', 'French'),
    undefined
  );
  assert.equal(getLessonOpening(lesson, 'guided', 'English'), undefined);
  assert.equal(
    getLessonOpening({ ...lesson, lesson_key: 'legacy' }, 'guided', 'French'),
    undefined
  );
  assert.equal(getLessonOpening(null, 'guided', 'French'), undefined);
});

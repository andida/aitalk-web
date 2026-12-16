import assert from 'node:assert/strict';
import test from 'node:test';

import { getLessonOpening } from './lesson-opening';
import catalog from './lesson-openings.json';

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

test('all 100 lessons have an instant tutor turn and a reply in each of the ten learning languages', () => {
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
    const keys = Object.keys(catalog);
    assert.equal(keys.length, 100);
    for (const lesson_key of keys) {
      const opening = getLessonOpening(
        { ...lesson, language, lesson_key },
        'guided',
        language
      );
      assert.ok(opening?.content && opening.suggestion?.primary);
      assert.notEqual(opening.content, opening.suggestion.primary);
      assert.equal(
        getLessonOpening(
          { ...lesson, language, lesson_key },
          'review',
          language
        )?.content,
        opening.content
      );
      assert.doesNotMatch(
        opening.content + opening.suggestion.primary,
        /undefined|\[object Object\]|\{\{|�/
      );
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

test('every level has four complete units with five unique lesson keys per unit', () => {
  const keys = Object.keys(catalog);
  for (let level = 1; level <= 5; level++) {
    for (let unit = 1; unit <= 4; unit++) {
      for (let n = 1; n <= 5; n++) {
        const prefix = 'l' + level + '_u0' + unit + '_l0' + n + '_';
        assert.equal(
          keys.filter((k) => k.startsWith(prefix)).length,
          1,
          prefix
        );
      }
    }
  }
});

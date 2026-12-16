import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';

import copy from './course-copy.json';
import { presentLesson } from './course-presentation';

const lesson = {
  id: 1,
  lesson_key: 'l1_u01_l01_greetings_and_names',
  language: 'French',
};
const translation = {
  id: 1,
  lesson_id: 1,
  native_language: 'Chinese',
  title: '[Chinese] French: Greetings and names',
  subtitle: '[Chinese] Practice in a real speaking scene',
};
test('native language fills seeded placeholders independently of UI locale', () => {
  const result = presentLesson(lesson, translation, 'en');
  assert.equal(result.title, '初次见面');
  assert.match(result.subtitle, /问好/);
  assert.ok(result.unit);
  assert.equal(
    presentLesson(
      lesson,
      { ...translation, title: '我的第一堂课', subtitle: '介绍自己' },
      'zh'
    ).title,
    '我的第一堂课'
  );
  assert.equal(
    presentLesson({ ...lesson, lesson_key: 'other' }, translation, 'zh').icon,
    undefined
  );
});
test('all course illustrations are local and have bilingual goals', () => {
  const entries = Object.entries(copy.lessons);
  assert.equal(entries.length, 100);
  for (const [lesson_key, row] of entries) {
    const result = presentLesson({ ...lesson, lesson_key }, translation, 'zh');
    assert.ok(result.icon && existsSync('public' + result.icon), lesson_key);
    assert.ok(row.goal.en && row.goal.zh && result.unit, lesson_key);
  }
});

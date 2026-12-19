import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { ieltsLesson } from './ielts-lesson';
import { PracticeStudio } from './practice-studio';
import { toeflLesson } from './toefl-lesson';
import { tutorLesson } from './tutor-lesson';

for (const lesson of [ieltsLesson, toeflLesson, tutorLesson]) {
  const en = lesson(false);
  const cn = lesson(true);
  test(en.label + ' has three localized tasks and matching prompts', () => {
    assert.equal(en.path, cn.path);
    assert.equal(new Set(en.tasks.map((t) => t.question)).size, 3);
    assert.deepEqual(
      en.tasks.map((t) => t.question),
      cn.tasks.map((t) => t.question)
    );
    for (const t of en.tasks) {
      assert.ok(t.sample && t.checks.length >= 2 && t.seconds > 0);
    }
  });
  for (const zh of [true, false]) {
    test(
      en.label +
        ' is usable without sign-in in ' +
        (zh ? 'Chinese' : 'English'),
      () => {
        const tasks = lesson(zh).tasks;
        const html = renderToStaticMarkup(
          <PracticeStudio tasks={tasks} zh={zh} />
        );
        assert.match(html, /role="timer"/);
        assert.match(html, /<textarea/);
        assert.ok(html.includes(zh ? '只计时' : 'Timer only'));
        assert.ok(html.includes(zh ? '录下回答' : 'Record reply'));
        assert.equal(html.includes(tasks[0].question), !tasks[0].repeat);
        assert.doesNotMatch(html, /<audio|<form|href=/);
      }
    );
  }
}
test('mock exercises use separate preparation and speaking limits', () => {
  const [, cue] = ieltsLesson(false).tasks;
  assert.equal(cue.prep, 60);
  assert.equal(cue.seconds, 120);
  const [repeat, ...interviews] = toeflLesson(false).tasks;
  assert.equal(repeat.repeat, true);
  assert.deepEqual(
    interviews.map((t) => t.seconds),
    [45, 45]
  );
});

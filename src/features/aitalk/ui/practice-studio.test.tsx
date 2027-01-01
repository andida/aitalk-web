import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { examAudio } from '../lib/exam-audio';
import { ExamAudioProvider } from './exam-player';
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
          <PracticeStudio
            tasks={tasks}
            tutor={lesson === tutorLesson}
            zh={zh}
          />
        );
        assert.match(html, /role="timer"/);
        assert.match(html, /<textarea/);
        assert.ok(html.includes(zh ? '只计时' : 'Timer only'));
        assert.ok(html.includes(zh ? '录下回答' : 'Record reply'));
        assert.equal(html.includes(tasks[0].question), !tasks[0].repeat);
        assert.doesNotMatch(html, /<audio|<form|href=/);
        if (lesson === tutorLesson) {
          assert.match(html, /data-lab="tutor"/);
          assert.match(html, /data-pvuv-event="guest_start"/);
          assert.match(html, /data-next="true"[^>]*disabled/);
          assert.doesNotMatch(html, /guest_complete/);
        } else {
          assert.doesNotMatch(html, /data-lab="tutor"/);
        }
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

test('exam controls share one lazy player and do not reveal the repeat text', () => {
  for (const zh of [true, false]) {
    for (const kind of ['ielts', 'toefl'] as const) {
      const { tasks } = (kind === 'ielts' ? ieltsLesson : toeflLesson)(zh);
      const html = renderToStaticMarkup(
        <ExamAudioProvider>
          <PracticeStudio zh={zh} tasks={tasks} audio={examAudio[kind]} />
        </ExamAudioProvider>
      );
      assert.equal(html.match(/<audio/g)?.length, 1);
      assert.match(html, /<audio preload="none"/);
      assert.doesNotMatch(html, /\.mp3|speechSynthesis/);
      assert.equal(html.includes(tasks[0].question), !tasks[0].repeat);
      assert.equal(html.includes(zh ? '听示范' : 'Sample'), !tasks[0].repeat);
      assert.ok(html.includes(zh ? '循环' : 'Loop'));
      assert.ok(html.includes(zh ? '重播' : 'Replay'));
      assert.ok(html.includes(zh ? '播放速度' : 'Playback speed'));
      for (const speed of [0.5, 0.75, 1, 1.25, 1.5])
        assert.ok(html.includes('value="' + speed + '"'));
    }
  }
});

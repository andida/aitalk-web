import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { ieltsLesson } from '../ui/ielts-lesson';
import { toeflLesson } from '../ui/toefl-lesson';
import { examAudio } from './exam-audio';

function digest(data: string | Buffer) {
  return createHash('sha256').update(data).digest('hex').slice(0, 12);
}

for (const kind of ['ielts', 'toefl'] as const) {
  test(
    kind + ' recordings match the published English text in both locales',
    () => {
      const lesson = kind === 'ielts' ? ieltsLesson : toeflLesson;
      for (const zh of [false, true]) {
        const { tasks } = lesson(zh);
        assert.equal(examAudio[kind].length, tasks.length);
        tasks.forEach((task, i) => {
          const pair = examAudio[kind][i];
          assert.equal(!pair.sample, task.question === task.sample);
          for (const part of ['question', 'sample'] as const) {
            const track = pair[part] ?? pair.question;
            assert.equal(track.textHash, digest(task[part]), track.src);
            assert.match(
              track.src,
              /^\/audio\/exams\/[a-z0-9-]+\.[a-f0-9]{12}\.mp3$/
            );
            const file = readFileSync('public' + track.src);
            assert.ok(track.src.endsWith('.' + digest(file) + '.mp3'));
            assert.ok(
              track.duration > 1 &&
                Math.abs(file.length / 16000 - track.duration) < 0.15,
              '128 kbps MP3 duration'
            );
          }
        });
      }
    }
  );
}

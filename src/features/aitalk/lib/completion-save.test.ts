import assert from 'node:assert/strict';
import test from 'node:test';

import { commitWithRetry, completionSaveNotice } from './completion-save';
import { saveTutorCompletion } from './tutor-completion';

test('a lost save response retries only the same report, never the tutor turn', async () => {
  let tutorCalls = 0;

  let attempts = 0;
  const reply = () => {
    tutorCalls++;
    return { task_passed: true, should_complete_lesson: true, score: 91 };
  };
  const report = await saveTutorCompletion(
    {
      mode: 'guided',
      autoSend: false,
      raw: reply(),
      criteria: ['Introduction'],
    },
    {
      commit: async (grade) => {
        const result = await commitWithRetry(async () => {
          attempts++;
          if (attempts === 1) {
            return { status: 0, error: { code: '' }, data: null };
          }
          return { status: 200, error: null, data: grade };
        });
        return result.data;
      },
    }
  );
  assert.equal(report?.score, 91);
  assert.equal(attempts, 2);
  assert.equal(tutorCalls, 1);
});
test('bounded retry for temporary errors, no retry for invalid requests or permissions', async () => {
  for (const [status, code, expected] of [
    [408, '', 2],
    [503, '', 2],
    [409, '40001', 2],
    [409, '40P01', 2],
    [400, '55P03', 2],
    [403, '42501', 1],
    [400, '22023', 1],
    [404, 'PGRST202', 1],
  ] as const) {
    let calls = 0;
    const failure = { status, error: { code } };
    assert.equal(
      await commitWithRetry(async () => {
        calls++;
        return failure;
      }),
      failure
    );
    assert.equal(calls, expected);
  }
});
test('successful saves are never repeated and failure copy does not ask for another turn', async () => {
  let calls = 0;
  await commitWithRetry(async () => {
    calls++;
    return { status: 200, error: null };
  });
  assert.equal(calls, 1);
  assert.match(completionSaveNotice(true), /无需重复发送/);
  assert.doesNotMatch(completionSaveNotice(false), /try again/i);
});

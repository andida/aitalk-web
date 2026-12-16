import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';

import {
  changeCourseLevel,
  completeLessonProgress,
  getActiveLearningPlan,
  getCourseTranslations,
  insertLessonAttempt,
  startLessonProgress,
  upsertProfile,
} from '../data';

type Client = Parameters<typeof startLessonProgress>[0];

// A deliberately offline Supabase contract double. No network or user data.
function clientDouble(rows: unknown[], error: Error | null = null) {
  const writes: Record<string, unknown>[] = [];
  const reads: string[] = [];
  const filters: unknown[][] = [];
  const query = {
    select: () => query,
    eq: (...args: unknown[]) => {
      filters.push(['eq', ...args]);
      return query;
    },
    in: (...args: unknown[]) => {
      filters.push(['in', ...args]);
      return query;
    },
    limit: async () => ({ data: rows, error }),
    upsert: (payload: Record<string, unknown>) => {
      writes.push(payload);
      return query;
    },
    then: (
      resolve: (value: { data: unknown[]; error: Error | null }) => unknown
    ) => Promise.resolve({ data: rows, error }).then(resolve),
  };
  const client = {
    auth: {
      getUser: async () => ({
        data: { user: { id: 'test-user' } },
        error: null,
      }),
    },
    from: (table: string) => {
      reads.push(table);
      return query;
    },
  } as unknown as Client;
  return { client, writes, reads, filters };
}

test('progress read errors stop writes rather than reset completed progress', async () => {
  const failure = new Error('database unavailable');
  const { client, writes } = clientDouble([], failure);
  await assert.rejects(startLessonProgress(client, 1), failure);
  assert.equal(writes.length, 0);
});

test('completion progress read failure does not overwrite counters or best score', async () => {
  const failure = new Error('database unavailable');
  const { client, writes } = clientDouble([], failure);
  await assert.rejects(
    completeLessonProgress(client, 1, undefined, {
      score: 80,
      countAttempt: true,
    }),
    failure
  );
  assert.deepEqual(writes, []);
});

test('selecting a completed lesson reads progress once without updating the plan or progress', async () => {
  const { client, writes, reads } = clientDouble([
    { status: 'completed', progress_percent: 100 },
  ]);
  const progress = await startLessonProgress(client, 7, 3, 'select');
  assert.equal(progress?.status, 'completed');
  assert.deepEqual(reads, ['user_lesson_progress']);
  assert.deepEqual(writes, []);
});

test('starting a completed lesson preserves completion and original start', async () => {
  const { client, writes } = clientDouble([
    { status: 'completed', progress_percent: 100, started_at: '2026-01-01' },
  ]);
  await startLessonProgress(client, 1);
  assert.equal(writes[0].status, 'completed');
  assert.equal(writes[0].progress_percent, 100);
  assert.equal(writes[0].started_at, '2026-01-01');
});

test('starting preserves advanced progress and initializes a new lesson', async () => {
  const existing = clientDouble([
    { status: 'in_progress', progress_percent: 65 },
  ]);
  await startLessonProgress(existing.client, 1);
  assert.equal(existing.writes[0].progress_percent, 65);
  const fresh = clientDouble([]);
  await startLessonProgress(fresh.client, 1);
  assert.equal(fresh.writes[0].status, 'in_progress');
  assert.equal(fresh.writes[0].progress_percent, 10);
});

test('translation loading skips queries without a native language', async () => {
  const { client, reads } = clientDouble([]);
  assert.deepEqual(await getCourseTranslations(client, [1], null), {});
  assert.equal(reads.length, 0);
});

test('translations batch only requested lessons in the native language', async () => {
  const row = { lesson_id: 7, title: '问候' };
  const { client, reads, filters } = clientDouble([row]);
  const result = await getCourseTranslations(client, [7, 8], {
    user_id: 'test-user',
    native_language: 'Chinese',
  });
  assert.deepEqual(result, { 7: row });
  assert.equal(result[8], undefined);
  assert.deepEqual(reads, ['course_lesson_i18n']);
  assert.deepEqual(filters, [
    ['in', 'lesson_id', [7, 8]],
    ['eq', 'native_language', 'Chinese'],
  ]);
});

test('translation errors propagate to the retry boundary', async () => {
  const failure = new Error('translation query failed');
  const { client } = clientDouble([], failure);
  await assert.rejects(
    getCourseTranslations(client, [7], {
      user_id: 'test-user',
      native_language_code: 'zh',
    }),
    failure
  );
});

// Exercise the actual PostgREST query builder without contacting Supabase.
function lessonClient(hasLessons = true) {
  const lesson = { id: 7, language: 'English', level_id: 1 };
  const plan = { id: 42, current_lesson_id: 3, level: '1' };
  const rows: Record<string, Record<string, unknown>[]> = {
    profile: [
      {
        user_id: 'learner',
        learn_language: 'English',
        level_language: '1',
        native_language: 'Chinese',
        learning_goal: 'travel',
        learning_focus: 'confidence',
        daily_study_minutes: 10,
        nick_name: 'Learner',
        learning_plan_created: true,
      },
    ],
    user_learning_plans: [plan],
    lesson_list_detail: hasLessons ? [lesson] : [],
    user_learning_plan_items: [
      {
        lesson_id: 7,
        plan_order: 1001,
        lesson_list_detail: lesson,
        status: 'in_progress',
      },
    ],
    user_lesson_progress: [{ lesson_id: 7, progress_percent: 65 }],
  };
  const writes: URL[] = [];
  const reads: URL[] = [];
  const client = createClient('https://example.invalid', 'offline', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input));
        const table = url.pathname.split('/').at(-1)!;
        if (init?.method === 'GET') {
          reads.push(url);
          const id = url.searchParams.get('lesson_id');
          if (table === 'user_lesson_progress' && id?.startsWith('eq.'))
            return Response.json(
              rows[table].filter((r) => id === 'eq.' + r.lesson_id)
            );
          return Response.json(rows[table] ?? []);
        }
        writes.push(url);
        if (url.searchParams.has('limit')) {
          return Response.json({ code: 'PGRST109' }, { status: 400 });
        }
        const payload = JSON.parse(String(init?.body));
        if (table === 'profile' && init?.method === 'PATCH') {
          return Response.json(payload);
        }
        return Response.json([{ ...rows[table]?.[0], ...payload }]);
      },
    },
  });
  return {
    client: {
      from: client.from.bind(client),
      auth: { getUser: async () => ({ data: { user: { id: 'learner' } } }) },
    } as unknown as Client,
    writes,
    reads,
    rows,
  };
}

test('lessons repair a stale current lesson for only the owned plan and keep progress', async () => {
  const { client, writes } = lessonClient();
  const active = await getActiveLearningPlan(client);
  assert.equal(active.plan?.current_lesson_id, 7);
  assert.equal(active.lesson?.id, 7);
  assert.equal(active.progress?.progress_percent, 65);
  assert.equal(writes.length, 1);
  assert.equal(writes[0].pathname, '/rest/v1/user_learning_plans');
  assert.equal(writes[0].searchParams.get('id'), 'eq.42');
  assert.equal(writes[0].searchParams.get('user_id'), 'eq.learner');
});

test('single-row lesson writes return the saved row without mutation limits', async () => {
  const { client } = lessonClient();
  assert.equal(
    (await upsertProfile(client, { dailyStudyMinutes: 15 }))
      ?.daily_study_minutes,
    15
  );
  assert.equal((await startLessonProgress(client, 7))?.progress_percent, 65);
  assert.equal(
    (await completeLessonProgress(client, 7))?.progress_percent,
    100
  );
  assert.equal(
    (
      await insertLessonAttempt(client, {
        lessonId: 7,
        practiceType: 'speaking',
      })
    )?.lesson_id,
    7
  );
});

test('level changes only update the signed-in learner and current language', async () => {
  const { client, writes } = lessonClient();
  assert.equal(await changeCourseLevel(client, 'English', '3'), 'saved');
  assert.equal(writes.length, 1);
  assert.equal(writes[0].pathname, '/rest/v1/profile');
  assert.equal(writes[0].searchParams.get('user_id'), 'eq.learner');
  assert.equal(writes[0].searchParams.get('learn_language'), 'eq.English');
  assert.equal(writes[0].searchParams.get('level_language'), 'eq.1');
});

test('invalid, stale, unchanged and unavailable levels never change progress or profile', async () => {
  const { client, writes } = lessonClient(false);
  for (const level of ['0', '6', '2xyz', '', '1.5']) {
    await assert.rejects(changeCourseLevel(client, 'English', level));
  }
  await assert.rejects(changeCourseLevel(client, 'Japanese', '3'));
  assert.equal(await changeCourseLevel(client, 'English', '1'), 'saved');
  assert.equal(await changeCourseLevel(client, 'English', '5'), 'unavailable');
  assert.deepEqual(writes, []);
});

test('current course fetches only its level, reuses catalog rows, and batches translations', async () => {
  const { client, reads, rows } = lessonClient();
  rows.user_learning_plans[0].current_lesson_id = 7;
  rows.course_lesson_i18n = [{ lesson_id: 7, title: '问候' }];
  const active = await getActiveLearningPlan(client, true);
  const read = (table: string) =>
    reads.filter((url) => url.pathname.endsWith('/' + table));
  assert.equal(read('lesson_list_detail').length, 1);
  assert.equal(
    read('lesson_list_detail')[0].searchParams.get('level_id'),
    'eq.1'
  );
  assert.equal(
    read('user_learning_plan_items')[0].searchParams.get('lesson_id'),
    'in.(7)'
  );
  assert.equal(
    read('user_learning_plan_items')[0].searchParams.get('select'),
    '*'
  );
  assert.equal(
    read('user_learning_plan_items')[0].searchParams.get('user_id'),
    'eq.learner'
  );
  assert.equal(read('course_lesson_i18n').length, 1);
  assert.equal(read('user_lesson_progress').length, 1);
  assert.equal(active.progress?.progress_percent, 65);
  assert.equal(active.lessonI18n?.title, '问候');
  assert.equal(active.translations?.[7], active.lessonI18n);
  assert.equal(active.items[0].lesson_list_detail?.language, 'English');
});

test('moving past a completed course entry never reuses its progress', async () => {
  const { client, rows, reads } = lessonClient();
  rows.lesson_list_detail.push({ id: 3, language: 'English', level_id: 1 });
  rows.user_learning_plan_items.push({
    lesson_id: 3,
    plan_order: 1000,
    status: 'completed',
  });
  const active = await getActiveLearningPlan(client, true);
  assert.equal(active.lesson?.id, 7);
  assert.deepEqual(
    reads
      .filter((r) => r.pathname.endsWith('/user_lesson_progress'))
      .map((r) => r.searchParams.get('lesson_id')),
    ['eq.3', 'eq.7']
  );
  assert.equal(active.progress?.lesson_id, 7);
});

test('selecting another lesson reads progress once and scopes both plan changes to the learner', async () => {
  const { client, rows, writes, reads } = lessonClient();
  rows.user_learning_plan_items[0].id = 98;
  await startLessonProgress(client, 7, 42, 'select');
  assert.equal(
    reads.filter((u) => u.pathname.endsWith('/user_lesson_progress')).length,
    1
  );
  for (const [table, id] of [
    ['user_learning_plans', 42],
    ['user_learning_plan_items', 98],
  ]) {
    const update = writes.find((u) => u.pathname.endsWith('/' + table));
    assert.equal(update?.searchParams.get('user_id'), 'eq.learner');
    assert.equal(update?.searchParams.get('id'), 'eq.' + id);
  }
});

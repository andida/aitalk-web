import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';

import { getTutorLessonContext, invokeCourseTutorAgent } from '../data';

function tutorClient() {
  const requests: URL[] = [];
  const lesson = { id: 3, language: 'French', level_id: 2 };
  const tables: Record<string, unknown[]> = {
    lesson_list_detail: [lesson],
    user_learning_plan_items: [{ plan_id: 8 }, { plan_id: 9 }],
    user_learning_plans: [
      { id: 7, language: 'French', level: 2 },
      { id: 8, language: 'English', level: 2 },
      { id: 9, language: 'French', level: 2 },
    ],
  };
  const client = createClient('https://local.invalid', 'test-only', {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: async (input) => {
        const url = new URL(String(input));
        requests.push(url);
        if (url.pathname === '/auth/v1/user')
          return Response.json({ id: 'learner' });
        return Response.json(tables[url.pathname.split('/').at(-1)!] ?? []);
      },
    },
  });
  const getUser = client.auth.getUser.bind(client.auth);
  client.auth.getUser = () => getUser('mock-session');
  return { client, requests, tables };
}

test('one verified user per turn, with plan membership checked only for guided practice', async () => {
  const { client, requests } = tutorClient();
  const turn = await getTutorLessonContext(client, 3);
  assert.equal(
    requests.some((url) => url.pathname.includes('learning_plan')),
    false
  );
  assert.equal(await turn.resolvePlan(7), 9);
  assert.equal(
    requests.filter((url) => url.pathname === '/auth/v1/user').length,
    1
  );
  for (const table of [
    'profile',
    'user_lesson_progress',
    'user_learning_plans',
    'user_learning_plan_items',
  ]) {
    const url = requests.find((q) => q.pathname.endsWith('/' + table));
    assert.equal(url?.searchParams.get('user_id'), 'eq.learner');
    if (table === 'user_learning_plans')
      assert.equal(url?.searchParams.get('status'), 'eq.active');
    if (table === 'user_learning_plan_items')
      assert.equal(url?.searchParams.get('lesson_id'), 'eq.3');
  }
});

test('a requested active plan without an owned lesson item is rejected', async () => {
  const { client, tables } = tutorClient();
  tables.user_learning_plan_items = [];
  const turn = await getTutorLessonContext(client, 3);
  assert.equal(await turn.resolvePlan(7), null);
});

test('verified speech turns reuse auth and start plan reads once before guided resolution', async () => {
  const { client, requests, tables } = tutorClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  assert.ok(user);
  tables.user_learning_plan_items = [{ plan_id: 9 }];
  const context = await getTutorLessonContext(client, 3, {
    verifiedUser: user,
    guided: true,
  });
  assert.equal(
    requests.filter((q) => q.pathname.includes('learning_plan')).length,
    2
  );
  assert.equal(await context.resolvePlan(7), 9);
  assert.equal(
    requests.filter((q) => q.pathname.includes('learning_plan')).length,
    2
  );
  assert.equal(
    requests.filter((q) => q.pathname === '/auth/v1/user').length,
    1
  );
});

test('voice setup requests only the authenticated learner level', async () => {
  const { client, requests, tables } = tutorClient();
  tables.profile = [{ level_language: 2 }];
  const turn = await getTutorLessonContext(client, 3);
  const profile = requests.find((u) => u.pathname.endsWith('/profile'))!;
  assert.equal(profile.searchParams.get('select'), 'level_language');
  assert.equal(profile.searchParams.get('user_id'), 'eq.learner');
  assert.equal(turn.profile?.level_language, 2);
});

test('a prepared turn sends the final words without another session read', async (t) => {
  const { client } = tutorClient();
  const session = t.mock.method(client.auth, 'getSession', async () =>
    assert.fail()
  );
  const upload = t.mock.fn(async () => Response.json({ main_reply: 'Hello' }));
  const result = await invokeCourseTutorAgent(
    client,
    { message: 'hi' },
    undefined,
    upload
  );
  assert.deepEqual(result, { main_reply: 'Hello' });
  assert.equal(upload.mock.callCount(), 1);
  assert.equal(session.mock.callCount(), 0);
});

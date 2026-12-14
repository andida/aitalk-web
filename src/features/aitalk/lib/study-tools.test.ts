import assert from 'node:assert/strict';
import test from 'node:test';

import { getCollectList, getStatistics } from '../data';
import { dayKey, studySummary } from './study-calendar';
import {
  completionBody,
  parseDefinition,
  saveItem,
  storeWord,
  studyRequest,
} from './study-tools';

const languages = { learn: 'French', native: 'Chinese' };

test('translations use the app prompt, correct direction and one isolated turn', () => {
  for (const toLearning of [true, false]) {
    const { messages } = completionBody(
      { tool: 'translate', text: 'abc', toLearning },
      languages
    );
    const system = JSON.parse(messages[0].content);
    assert.equal(system.prompt_id, 167);
    assert.equal(system.chat_type, 167);
    assert.equal(
      system.params.LearnLanguage,
      toLearning ? 'Chinese' : 'French'
    );
    assert.equal(
      system.params.NativeLanguage,
      toLearning ? 'French' : 'Chinese'
    );
    assert.deepEqual(messages.slice(1), [{ role: 'user', content: 'abc' }]);
  }
  assert.equal(
    JSON.parse(
      completionBody({ tool: 'dictionary', text: 'test' }, languages)
        .messages[0].content
    ).prompt_id,
    180
  );
});

test('study tool rejects invalid operations, blank entries and oversized input', () => {
  for (const input of [
    { tool: 'dictionary', text: '   ' },
    { tool: 'dictionary', text: 'a'.repeat(101) },
    { tool: 'translate', text: 'a'.repeat(4001), toLearning: false },
    { tool: 'chat', text: 'abc' },
  ]) {
    assert.equal(studyRequest.safeParse(input).success, false);
  }
});

test('definition parser accepts app variants but rejects malformed responses', () => {
  assert.deepEqual(
    parseDefinition(
      '```json\n{"phonetic":"a","targetMeaning":" b ","sentence":"c","target_sentence":"d"}\n```'
    ),
    {
      phonetic: 'a',
      target_meaning: 'b',
      sentence: 'c',
      target_sentence: 'd',
    }
  );
  assert.throws(() => parseDefinition('{"word":"a"}'));
  assert.throws(() => parseDefinition('free count is 0'));
});

test('calendar merges local and remote counts and retains a streak ending yesterday', () => {
  const rows = [
    '2024-02-28',
    '2024-02-29',
    '2024-03-01',
    '2024-03-01',
    '2024-02-31',
    'invalid',
    '2025-03-01',
  ].map((date) => ({ date, today_count: 1 }));
  rows.push({ date: '2024-03-02', today_count: 0 });
  const summary = studySummary(rows, new Date(2024, 2, 2));
  assert.equal(summary.current, 3);
  assert.equal(summary.best, 3);
  assert.equal(summary.counts.size, 3);
  assert.equal(summary.counts.get('2024-03-01'), 2);
  assert.equal(studySummary(rows, new Date(2024, 2, 3)).current, 0);
});

test('calendar uses local dates for instants and handles the new year', () => {
  const today = new Date(2026, 0, 1, 0, 15);
  const summary = studySummary(
    [
      { date: today.toISOString(), today_count: 3 },
      { date: '2025-12-31', today_count: 2 },
    ],
    today
  );
  assert.equal(summary.current, 2);
  assert.equal(summary.counts.get(dayKey(today)), 3);
});

type Client = Parameters<typeof getCollectList>[0];

test('collection reads are account scoped, paginated, and exclude missing words', async () => {
  const filters: unknown[] = [];
  const ranges: unknown[] = [];
  const row = {
    id: 2,
    type: '1',
    language: 'French',
    word: { word: 'Salut !' },
  };
  const query = {
    select: () => query,
    order: () => query,
    eq: (...args: unknown[]) => {
      filters.push(args);
      return query;
    },
    gt: (...args: unknown[]) => {
      filters.push(args);
      return query;
    },
    range: async (from: number, to: number) => {
      ranges.push([from, to]);
      return {
        data:
          from === 0
            ? Array(500).fill(row)
            : [
                { ...row, type: 0 },
                { ...row, word: null },
              ],
        error: null,
      };
    },
  };
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: 'me' } } }) },
    from: () => query,
    rpc: async () => ({ data: 0 }),
  } as unknown as Client;
  const result = await getCollectList(client);
  assert.equal(result.length, 501);
  assert.equal(result[500].type, '0');
  assert.deepEqual(ranges, [
    [0, 499],
    [500, 999],
  ]);
  assert.deepEqual(filters.slice(0, 2), [
    ['user_id', 'me'],
    ['status', 1],
  ]);
  await getStatistics(client);
  assert.deepEqual(filters.slice(-2), [
    ['user_id', 'me'],
    ['today_count', 0],
  ]);
});

test('saving a sentence never erases a definition and uses the app collection key', async () => {
  const writes: Record<string, unknown>[] = [];
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    limit: () => query,
    maybeSingle: async () => ({ data: null, error: null }),
    single: async () => ({ data: { id: 12 }, error: null }),
    upsert: (
      data: Record<string, unknown>,
      options: Record<string, unknown>
    ) => {
      writes.push({ data, options });
      return query;
    },
  };
  const client = { from: () => query } as unknown as Client;
  const word = await storeWord(client, 'bonjour', languages);
  await saveItem(client, 'ab-cd', 'French', word.id, '1');
  assert.deepEqual(writes[0].options, {
    onConflict: 'word',
    ignoreDuplicates: true,
  });
  assert.deepEqual(writes[1].data, {
    user_id: 'ab-cd',
    content_id: 12,
    type: '1',
    status: 1,
    language: 'French',
    user_id_content_id_type: 'AB-CD_12_1',
  });
});

import assert from 'node:assert/strict';
import test from 'node:test';

import { settingsPatch } from './learning-settings';
import { topicCard } from './topic-cards';

const profile = {
  user_id: 'test',
  learn_language: 'English',
  native_language: 'Chinese',
  learning_focus: 'confidence',
  daily_study_minutes: 10,
  level_language: '2',
};
const initial = {
  name: '  New name  ',
  learn: 'English',
  native: 'Chinese',
  focus: 'confidence',
  minutes: 10,
};
const languages = [
  {
    id: 1,
    language_name: 'French',
    language_code: 'fr-FR',
    native_name: 'Français',
  },
];

test('settings preserve the active level and do not touch course history', () => {
  assert.deepEqual(settingsPatch({ ...initial, minutes: 15 }, profile, []), {
    nick_name: 'New name',
    learning_focus: 'confidence',
    daily_study_minutes: 15,
  });
  assert.equal(
    settingsPatch({ ...initial, native: 'French' }, profile, languages)
      .native_language_code,
    'fr-FR'
  );
});

test('switching courses restores existing preferences and honors explicit edits', () => {
  const plan = {
    id: 1,
    user_id: 'test',
    language: 'French',
    level: '4',
    daily_minutes: 20,
    focus: 'listening',
    goal: 'travel',
  };
  const data = { ...initial, learn: 'French' };
  const saved = settingsPatch(data, profile, languages, plan);
  assert.equal(saved.level_language, '4');
  assert.equal(saved.learn_language_code, 'fr-FR');
  assert.equal(saved.learning_focus, 'listening');
  assert.equal(saved.daily_study_minutes, 20);
  assert.equal(
    settingsPatch({ ...data, minutes: 5 }, profile, languages, plan)
      .daily_study_minutes,
    5
  );
  assert.equal(settingsPatch(data, profile, languages).level_language, '1');
});

test('invalid profile fields do not produce an update', () => {
  for (const change of [
    { minutes: 6 },
    { name: ' ' },
    { focus: 'invalid' },
    { learn: 'Missing' },
    { native: 'Missing' },
  ])
    assert.throws(() =>
      settingsPatch({ ...initial, ...change }, profile, languages)
    );
});

test('tutor instructions cannot become a visible topic card or opening', () => {
  const topic = {
    id: 8,
    title: '食品制作',
    desc: 'you should start the conversation',
    content: 'internal instruction',
  };
  const card = topicCard(topic, 'en', 'en-GB');
  assert.equal(card.group, 'food');
  assert.match(card.question, /cook/);
  assert.doesNotMatch(JSON.stringify(card), /you should|internal instruction/);
  assert.match(topicCard(topic, 'zh', 'fr-FR').question, /voudrais/);
  assert.equal(topicCard(topic, 'zh', 'fr-FR').category, '美食');
});

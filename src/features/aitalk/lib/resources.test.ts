import assert from 'node:assert/strict';
import test from 'node:test';

import { meta, resolve } from '../resources/catalog';
import { guides, roundup } from '../resources/guides';
import { clock, estimate, wordCount } from '../resources/measure';
import { quizzes } from '../resources/questions';
import {
  compareLinks,
  resourcePages,
  toolLinks,
  type Section,
} from './resource-links';

test('public directory covers all tools and distinct comparisons', () => {
  assert.equal(Object.keys(toolLinks).length, 8);
  assert.equal(Object.keys(compareLinks).length, 15);
  assert.equal(new Set(resourcePages).size, 25);
  assert.deepEqual(
    Object.keys(compareLinks).sort(),
    [...Object.keys(guides), roundup].sort()
  );
  assert.equal(new Set(Object.values(guides).map((g) => g.scene)).size, 14);
  for (const g of Object.values(guides))
    assert.equal(new URL(g.url).protocol, 'https:');
  for (const invalid of [
    'constructor',
    '__proto__',
    'missing',
    'english-level-test',
  ])
    assert.throws(
      () => resolve('compare', invalid, false),
      /NEXT_HTTP_ERROR_FALLBACK|NEXT_NOT_FOUND/
    );
});
test('locales have distinct titles, descriptions and matching canonical paths', () => {
  const titles = new Set(),
    descriptions = new Set();
  const width = (s: string) => s.replace(/[^\x00-\xff]/g, 'xx').length;
  for (const path of resourcePages)
    for (const zh of [false, true]) {
      const [, section, slug] = path.split('/');
      const entry = resolve(section as Section, slug, zh);
      const m = meta(entry, zh);
      assert.equal(m.canonicalUrl, path);
      assert.ok(
        m.title.startsWith(entry.keyword) &&
          m.description.includes(entry.keyword)
      );
      assert.ok(width(m.title) <= 60 && width(m.title) >= 15, m.title);
      assert.ok(
        width(m.description) >= 70 && width(m.description) <= 160,
        m.description
      );
      titles.add(m.title);
      descriptions.add(m.description);
    }
  assert.equal(titles.size, 50);
  assert.equal(descriptions.size, 50);
});
test('each quiz has valid choices and bilingual feedback', () => {
  const items = Object.values(quizzes).flat();
  assert.equal(items.length, 42);
  assert.equal(new Set(items.map((x) => x.prompt)).size, 42);
  for (const item of items) {
    assert.equal(new Set(item.choices).size, 3);
    assert.ok(item.choices[item.correct]);
    assert.ok(item.reason.every(Boolean));
  }
  assert.ok(quizzes['english-listening-test'].every((q) => q.audio));
});
test('speaking time accounts for punctuation, pauses and invalid rates', () => {
  assert.equal(wordCount("We’re here. It's a 15-minute walk!"), 6);
  assert.equal(wordCount('   ... '), 0);
  assert.equal(clock(estimate(300, 120, 15)!), '2:45');
  assert.equal(estimate(0, 120, 10), 0);
  assert.equal(estimate(1, 130, 0), 1);
  for (const n of [NaN, 0, 39, 301, Infinity])
    assert.equal(estimate(10, n, 0), null);
  for (const p of [NaN, -1, 601]) assert.equal(estimate(1, 140, p), null);
});

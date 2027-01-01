import assert from 'node:assert/strict';
import test from 'node:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { guestDrills } from './guest-drills';
import { GuestPractice } from './guest-practice';

for (const [name, turns] of Object.entries(guestDrills)) {
  test(name + ' offers three distinct, bilingual practice turns', () => {
    assert.equal(turns.length, 3);
    assert.equal(
      new Set(turns.map((turn) => turn.question)).size,
      turns.length
    );
    for (const turn of turns) {
      assert.equal(new Set(turn.choices).size, 2);
      assert.ok(turn.choices[turn.correct]);
      assert.ok(turn.why && turn.whyZh);
    }
  });
  for (const zh of [false, true]) {
    test(
      name + ' renders an anonymous first turn in ' + (zh ? 'zh' : 'en'),
      () => {
        const html = renderToStaticMarkup(
          <GuestPractice title={name} turns={turns} zh={zh} notes />
        );
        assert.ok(html.includes(turns[0].question));
        assert.ok(html.includes(zh ? '听问题' : 'Listen'));
        assert.ok(html.includes(zh ? '录下回答' : 'Record reply'));
        assert.equal((html.match(/aria-pressed="false"/g) || []).length, 2);
        assert.doesNotMatch(html, /href=|<audio|<form/);
        assert.match(html, /<details class="[^"]*">.*<textarea/);
        assert.equal(
          (html.match(/data-pvuv-event="guest_start"/g) || []).length,
          2
        );
        assert.doesNotMatch(html, /guest_progress|guest_complete/);
      }
    );
  }
}

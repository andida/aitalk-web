import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

for (const locale of ['zh', 'en']) {
  test(`Product copy focuses on practice in ${locale}`, () => {
    for (const page of ['common', 'landing', 'pages/pricing']) {
      const file = `src/config/locale/messages/${locale}/${page}.json`;
      const copy = JSON.parse(readFileSync(file, 'utf8'));
      const text = JSON.stringify(page === 'common' ? copy.metadata : copy);
      assert.doesNotMatch(
        text,
        /OpenAI|GPT-\d|Dragon ?HD|Microsoft Azure|\bTTS\b|#sync|账号打通|同步|\bsync(?:ed|s)?\b/i,
        file
      );
    }
  });
}

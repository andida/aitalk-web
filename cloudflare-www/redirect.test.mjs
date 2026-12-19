import assert from 'node:assert/strict';
import test from 'node:test';

import redirect from './redirect.mjs';

for (const path of [
  '/',
  '/zh/ielts-speaking-practice?src=one&src=two',
  '/a%2Fb?text=a%20b',
  '//example.org/?next=//example.org',
]) {
  for (const scheme of ['http', 'https']) {
    test(scheme + ' www forwards to apex ' + path, () => {
      const result = redirect.fetch(
        new Request(scheme + '://www.aitalk.im' + path)
      );
      assert.equal(result.status, 301);
      assert.equal(result.headers.get('location'), 'https://aitalk.im' + path);
    });
  }
}
test('never redirects the apex to itself', () => {
  assert.equal(redirect.fetch(new Request('https://aitalk.im/')).status, 404);
});

import assert from 'node:assert/strict';
import test from 'node:test';

import { serveExamAudio } from '../../../../cloudflare/exam-audio';

const url = 'https://aitalk.im/audio/exams/example.mp3';
async function response(
  range?: string,
  method = 'GET',
  ifRange?: string,
  withLength = true
) {
  const headers = new Headers();
  if (range) headers.set('Range', range);
  if (ifRange) headers.set('If-Range', ifRange);
  return serveExamAudio(new Request(url, { headers, method }), {
    async fetch() {
      return new Response(method === 'HEAD' ? null : '0123456789', {
        headers: {
          'Content-Type': 'audio/mpeg',
          ETag: '"abc"',
          'Cache-Control': 'public,max-age=31536000,immutable',
          ...(withLength ? { 'Content-Length': '10' } : {}),
        },
      });
    },
  });
}
test('exam audio supports Safari probes, streaming, suffixes and seeking', async () => {
  for (const [range, body, span] of [
    ['0-1', '01', '0-1'],
    ['0-', '0123456789', '0-9'],
    ['5-', '56789', '5-9'],
    ['-2', '89', '8-9'],
    ['7-11', '789', '7-9'],
  ]) {
    for (const hasSize of [true, false]) {
      const res = await response('bytes=' + range, 'GET', '"abc"', hasSize);
      assert.equal(res.status, 206);
      assert.equal(res.headers.get('Content-Range'), 'bytes ' + span + '/10');
      assert.equal(res.headers.get('Content-Length'), String(body.length));
      assert.equal(res.headers.get('Accept-Ranges'), 'bytes');
      assert.match(res.headers.get('Cache-Control')!, /immutable/);
      assert.equal(await res.text(), body);
    }
  }
});
test('invalid, conditional and ordinary requests retain HTTP semantics', async () => {
  for (const range of ['bytes=10-', 'bytes=5-2', 'bytes=-0']) {
    const res = await response(range);
    assert.equal(res.status, 416);
    assert.equal(res.headers.get('Content-Range'), 'bytes */10');
  }
  for (const res of [
    await response(),
    await response('bytes=0-2,5-7'),
    await response('bytes=0-1', 'GET', '"old"'),
  ]) {
    assert.equal(res.status, 200);
    assert.equal(await res.text(), '0123456789');
  }
  const head = await response('bytes=0-1', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(await head.text(), '');
  const missing = new Response('missing', { status: 404 });
  assert.equal(
    await serveExamAudio(new Request(url), { fetch: async () => missing }),
    missing
  );
});

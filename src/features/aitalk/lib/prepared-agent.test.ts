import assert from 'node:assert/strict';
import test from 'node:test';

import { prepareAgentRequest } from './prepared-agent';

const url = 'https://fixture.test/agent';
const context = { source: 'web', topic_title: '☕\n雪' };
const message = 'Yes, please!';
const body = { message, messages: [{ role: 'user', content: message }] };

test('warm request is ordinary JSON only after a single confirmed turn', async (t) => {
  let reader!: ReadableStreamDefaultReader<Uint8Array>;
  let raw = '';
  const request = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, init: RequestInit) => {
      assert.equal(new Headers(init.headers).get('X-Aitalk-Prepare'), '1');
      reader = (init.body as ReadableStream).getReader();
      const decoder = new TextDecoder();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        raw += decoder.decode(value);
      }
      return new Response('reply');
    }
  );
  const send = prepareAgentRequest(
    url,
    'fixture',
    context,
    new AbortController().signal
  )!;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(raw, JSON.stringify(context).slice(0, -1) + ',\n');
  const pending = send(body)!;
  assert.throws(() => send(body), /already sent/);
  assert.equal(await (await pending).text(), 'reply');
  assert.deepEqual(JSON.parse(raw), { ...context, ...body });
  assert.equal(request.mock.callCount(), 1);
});

test('a failed warmup can fall back only before sending speech', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => {
    throw Error('offline');
  });
  const { signal } = new AbortController();
  const failed = prepareAgentRequest(url, 'fixture', context, signal)!;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(failed(body), undefined);
  const active = prepareAgentRequest(url, 'fixture', context, signal)!;
  await assert.rejects(active(body)!, /interrupted/);
  assert.throws(() => active(body), /already sent/);
});

test('aborting while recording terminates the open upload without a transcript', async (t) => {
  const cancel = new AbortController();
  let response!: Promise<string>;
  t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, init: RequestInit) => {
      response = new Response(init.body).text();
      return new Response(await response);
    }
  );
  const send = prepareAgentRequest(url, 'fixture', context, cancel.signal)!;
  cancel.abort();
  await assert.rejects(response, /Cancelled/);
  assert.throws(() => send(body), { name: 'AbortError' });
});

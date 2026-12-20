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
  const configure = prepareAgentRequest(
    url,
    'fixture',
    new AbortController().signal
  )!;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(raw, '{');
  const send = configure(context)!;
  assert.throws(() => configure(context), /already configured/);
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
  const failed = prepareAgentRequest(url, 'fixture', signal)!(context)!;
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(failed(body), undefined);
  const active = prepareAgentRequest(url, 'fixture', signal)!(context)!;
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
  const send = prepareAgentRequest(url, 'fixture', cancel.signal)!(context)!;
  cancel.abort();
  await assert.rejects(response, /Cancelled/);
  assert.throws(() => send(body), { name: 'AbortError' });
});

const production = 'https://agent.aitalk.im/course-tutor-agent';
test('the tutor binding authenticates before context is available and reads one final transcript', async (t) => {
  const network = t.mock.method(globalThis, 'fetch', async () => {
    throw new Error('Unexpected network');
  });
  const started = Promise.withResolvers<void>();
  let json: unknown;
  const service = {
    fetch: t.mock.fn(async (req: Request) => {
      assert.equal(req.headers.get('Authorization'), 'Bearer fixture');
      assert.equal(req.headers.get('X-Aitalk-Prepare'), '1');
      assert.equal(req.method, 'POST');
      started.resolve();
      json = await req.json();
      return new Response('ok');
    }),
  };
  const configure = prepareAgentRequest(
    production,
    'fixture',
    new AbortController().signal,
    service
  )!;
  await started.promise;
  assert.equal(json, undefined);
  const send = configure(context)!;
  assert.equal(json, undefined);
  assert.equal(await (await send(body)!).text(), 'ok');
  assert.deepEqual(json, { ...context, ...body });
  assert.equal(service.fetch.mock.callCount(), 1);
  assert.equal(network.mock.callCount(), 0);
});

test('a cancelled profile read aborts the direct upload before sending any history', async () => {
  const c = new AbortController();
  let received!: Promise<string>;
  const configure = prepareAgentRequest(production, 'fixture', c.signal, {
    async fetch(req) {
      received = req.text();
      return new Response(await received);
    },
  })!;
  c.abort();
  await assert.rejects(received, /Cancelled|Abort/);
  assert.throws(() => configure(context), { name: 'AbortError' });
});

test('custom agent URL bypasses production binding', async (t) => {
  const request = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, init: RequestInit) =>
      new Response(await new Response(init.body).text())
  );
  const service = {
    fetch: t.mock.fn(async () => new Response('not expected')),
  };
  const send = prepareAgentRequest(
    url,
    'fixture',
    new AbortController().signal,
    service
  )!(context)!;
  assert.deepEqual(await (await send(body)!).json(), { ...context, ...body });
  assert.equal(service.fetch.mock.callCount(), 0);
  assert.equal(request.mock.callCount(), 1);
});

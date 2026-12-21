import assert from 'node:assert/strict';
import test from 'node:test';

import { streamTutorSpeech } from './tutor-speech';

const input = {
  lang: 'en-US',
  text: 'Tea & <coffee>?',
  name: 'en-US-Jenny:DragonHDLatestNeural',
  style: 'friendly',
};
const { signal } = new AbortController();

test('first MP3 bytes are readable before synthesis completes, with escaped SSML', async (t) => {
  let end!: () => void;
  const source = new Response(
    new ReadableStream({
      start(c) {
        c.enqueue(new Uint8Array([1, 2]));
        end = () => c.close();
      },
    })
  );
  const request = t.mock.method(globalThis, 'fetch', async () => source);
  const result = await streamTutorSpeech(
    input,
    signal,
    async () => assert.fail(),
    'fixture',
    'southeastasia'
  );
  const [url, init] = request.mock.calls[0].arguments as [string, RequestInit];
  assert.equal(
    url,
    'https://southeastasia.tts.speech.microsoft.com/cognitiveservices/v1'
  );
  const headers = new Headers(init.headers);
  assert.equal(headers.get('Accept-Encoding'), 'identity');
  assert.equal(headers.get('Ocp-Apim-Subscription-Key'), 'fixture');
  assert.match(
    String(init.body),
    /xmlns="http:\/\/www.w3.org\/2001\/10\/synthesis"/
  );
  assert.match(String(init.body), /Tea &amp; &lt;coffee&gt;\?/);
  const reader = result.body!.getReader();
  assert.deepEqual((await reader.read()).value, new Uint8Array([1, 2]));
  end();
  assert.equal((await reader.read()).done, true);
});

test('missing configuration and service failures fall back, limits and cancellation do not', async (t) => {
  let status = 503;
  const request = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response(null, { status })
  );
  const fallback = t.mock.fn(async () => new Response('backup'));
  for (const key of ['', 'fixture'])
    assert.equal(
      await (
        await streamTutorSpeech(input, signal, fallback, key, 'southeastasia')
      ).text(),
      'backup'
    );
  status = 429;
  assert.equal(
    (
      await streamTutorSpeech(
        input,
        signal,
        fallback,
        'fixture',
        'southeastasia'
      )
    ).status,
    429
  );
  await assert.rejects(
    streamTutorSpeech(
      input,
      AbortSignal.abort(),
      fallback,
      'fixture',
      'southeastasia'
    )
  );
  assert.equal(fallback.mock.callCount(), 2);
  assert.equal(request.mock.callCount(), 2);
});
test('standby REST synthesis uses the same compact audio format as the socket', async (t) => {
  const request = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('ok')
  );
  await streamTutorSpeech(
    input,
    signal,
    async () => assert.fail(),
    'key',
    'southeastasia',
    'audio-16khz-64kbitrate-mono-mp3'
  );
  const [, init] = request.mock.calls[0].arguments as [string, RequestInit];
  assert.equal(
    new Headers(init.headers).get('X-Microsoft-OutputFormat'),
    'audio-16khz-64kbitrate-mono-mp3'
  );
});

test('Worker REST synthesis never follows redirects with the speech key', async (t) => {
  const outbound = t.mock.method(
    globalThis,
    'fetch',
    async (_url: string, init: RequestInit) => {
      assert.equal(init.redirect, 'manual');
      return Response.redirect('https://example.org/other', 307);
    }
  );
  const response = await streamTutorSpeech(
    input,
    signal,
    async () => new Response('fallback'),
    'fixture',
    'southeastasia'
  );
  assert.equal(await response.text(), 'fallback');
  assert.equal(outbound.mock.callCount(), 1);
  assert.equal(outbound.mock.calls[0].arguments[1]?.redirect, 'manual');
});

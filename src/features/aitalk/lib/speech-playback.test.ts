import assert from 'node:assert/strict';
import test from 'node:test';

import {
  lookupSpeech,
  playSpeech,
  preferCachedSpeech,
  speechCacheKey,
} from './speech-playback';

test('speech caching keeps SHA-256 keys when Web Crypto is available', async () => {
  assert.equal(
    await speechCacheKey('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );
});

test('speech skips caching when Web Crypto is absent or blocked', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!;
  t.after(() => {
    Object.defineProperty(globalThis, 'crypto', original);
  });
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: {},
  });
  assert.equal(await speechCacheKey('hello'), null);
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: { subtle: { digest: () => Promise.reject(new Error('denied')) } },
  });
  assert.equal(await speechCacheKey('hello'), null);
});

class TestAudio extends EventTarget {
  src = '';
  plays = 0;
  currentTime = 0;
  duration = 5;
  error?: { code: number };
  load() {
    this.dispatchEvent(new Event('loadedmetadata'));
  }
  ended = true;
  paused = false;
  playbackRate = 1;
  disableRemotePlayback = false;
  pause() {}
  removeAttribute() {
    this.src = '';
    this.currentTime = 0;
  }
  async play() {
    this.plays++;
    if (this.src === 'blob:stream')
      source.dispatchEvent(new Event('sourceopen'));
    else {
      this.dispatchEvent(new Event('playing'));
      this.dispatchEvent(new Event('ended'));
    }
  }
}
let source: TestSource;
class TestSource extends EventTarget {
  static isTypeSupported(type: string) {
    return type === 'audio/mpeg';
  }
  addSourceBuffer() {
    if (rejectStream) throw new Error('Unsupported decoder');
    const buffer = new EventTarget();
    return Object.assign(buffer, {
      appendBuffer(part: Uint8Array) {
        chunks.push(...part);
        audio.dispatchEvent(new Event('playing'));
        buffer.dispatchEvent(new Event('updateend'));
      },
    });
  }
  endOfStream() {
    audio.dispatchEvent(new Event('ended'));
  }
}

let audio: TestAudio;
let chunks: number[];
let rejectStream = false;
test('streaming speech on a shared audio element', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'MediaSource');
  Object.defineProperty(globalThis, 'MediaSource', {
    configurable: true,
    value: TestSource,
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'MediaSource', original);
    else Reflect.deleteProperty(globalThis, 'MediaSource');
  });
  t.mock.method(URL, 'createObjectURL', (value: unknown) => {
    if (!(value instanceof TestSource)) return 'blob:file';
    source = value;
    return 'blob:stream';
  });
  const revoked = t.mock.method(URL, 'revokeObjectURL', () => undefined);
  function setup() {
    chunks = [];
    rejectStream = false;
    audio = new TestAudio();
    const cache: Blob[] = [];
    const abort = new AbortController();
    let playing!: () => void;
    const start = new Promise<void>((resolve) => {
      playing = resolve;
    });
    const options = {
      audio: audio as unknown as HTMLAudioElement,
      signal: abort.signal,
      cache: (blob: Blob) => cache.push(blob),
      rate: () => 0.8,
      onPlaying: playing,
    };
    let writer!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(handle) {
        writer = handle;
      },
    });
    const response = new Response(body, {
      headers: { 'Content-Type': 'audio/mpeg' },
    });
    return { cache, abort, start, options, writer, response };
  }

  await t.test(
    'standby starts from a burst before EOF and preserves all subsequent samples',
    async () => {
      const { options, writer, response, start, cache } = setup();
      response.headers.set('X-Aitalk-Buffer', 'standby');
      const done = playSpeech(response, options);
      writer.enqueue(new Uint8Array(1500));
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(chunks.length, 0);
      writer.enqueue(new Uint8Array(2700));
      await start;
      assert.equal(chunks.length, 4200);
      writer.enqueue(Uint8Array.of(2));
      writer.close();
      await done;
      assert.equal(cache[0].size, 4201);
      assert.equal(chunks[4200], 2);
    }
  );
  await t.test(
    'when the next packet stalls the bounded wait releases the first and retains the pending read',
    async () => {
      const { options, writer, response, start } = setup();
      response.headers.set('X-Aitalk-Buffer', 'standby');
      const done = playSpeech(response, options);
      writer.enqueue(Uint8Array.of(1));
      await start;
      assert.deepEqual(chunks, [1]);
      writer.enqueue(Uint8Array.of(2));
      writer.close();
      await done;
      assert.deepEqual(chunks, [1, 2]);
    }
  );
  await t.test(
    'a cancellation during startup never starts playback or caches partial audio',
    async () => {
      const { options, writer, response, abort, cache } = setup();
      response.headers.set('X-Aitalk-Buffer', 'standby');
      const done = playSpeech(response, options);
      writer.enqueue(Uint8Array.of(1));
      await new Promise((resolve) => setImmediate(resolve));
      abort.abort();
      await assert.rejects(done, { name: 'AbortError' });
      writer.close();
      assert.equal(cache.length, 0);
      assert.equal(chunks.length, 0);
    }
  );
  await t.test(
    'a 128 kbps standby response gets enough headroom even when 64 was requested',
    async () => {
      const { options, writer, response, start } = setup();
      response.headers.set('X-Aitalk-Buffer', 'standby');
      const done = playSpeech(response, options);
      const first = new Uint8Array(4608);
      first.set([255, 243, 200, 196]);
      writer.enqueue(first);
      await new Promise((resolve) => setImmediate(resolve));
      assert.equal(chunks.length, 0);
      writer.enqueue(new Uint8Array(2000));
      await start;
      assert.equal(chunks.length, 6608);
      writer.close();
      await done;
    }
  );
  await t.test(
    'a silent freeze after the complete download resumes exactly once at the last position',
    async (t) => {
      t.mock.timers.enable({ apis: ['setInterval'] });
      const { options, response, writer, start, cache } = setup();
      const positions: number[] = [];
      const original = audio.play.bind(audio);
      audio.play = async () => {
        positions.push(audio.currentTime);
        await original();
      };
      const result = playSpeech(response, options);
      writer.enqueue(Uint8Array.of(1, 2));
      await start;
      t.mock.method(source, 'endOfStream', () => {});
      audio.ended = false;
      audio.currentTime = 1.25;
      t.mock.timers.tick(900);
      assert.equal(audio.plays, 1);
      writer.close();
      await new Promise((r) => setImmediate(r));
      audio.paused = true;
      t.mock.timers.tick(720);
      assert.equal(audio.plays, 1);
      audio.paused = false;
      t.mock.timers.tick(360);
      audio.currentTime = 1.75;
      t.mock.timers.tick(540);
      assert.equal(audio.plays, 1);
      t.mock.timers.tick(180);
      audio.ended = true;
      await result;
      assert.deepEqual(positions, [0, 1.75]);
      assert.equal(cache.length, 1);
      t.mock.timers.tick(2000);
      assert.equal(audio.plays, 2);
    }
  );
  await t.test(
    'stopping a downloaded stream clears its stalled playback monitor',
    async (t) => {
      t.mock.timers.enable({ apis: ['setInterval'] });
      const { options, response, writer, start, abort } = setup();
      const result = playSpeech(response, options);
      writer.enqueue(Uint8Array.of(1));
      await start;
      t.mock.method(source, 'endOfStream', () => {});
      audio.ended = false;
      audio.currentTime = 1;
      writer.close();
      await new Promise((r) => setImmediate(r));
      abort.abort();
      await assert.rejects(result, { name: 'AbortError' });
      t.mock.timers.tick(1200);
      assert.equal(audio.plays, 1);
    }
  );
  await t.test(
    'managed playback absorbs a missed packet burst without delaying a full buffer',
    async (t) => {
      const before = Object.getOwnPropertyDescriptor(
        globalThis,
        'ManagedMediaSource'
      );
      Object.defineProperty(globalThis, 'ManagedMediaSource', {
        value: TestSource,
        configurable: true,
      });
      t.after(() => {
        if (before)
          Object.defineProperty(globalThis, 'ManagedMediaSource', before);
        else Reflect.deleteProperty(globalThis, 'ManagedMediaSource');
      });
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const { response, writer, start, options } = setup();
      const result = playSpeech(response, options);
      const burst = new Uint8Array(6144);
      burst.set([255, 243, 200, 196]);
      writer.enqueue(burst);
      await new Promise((r) => setImmediate(r));
      t.mock.timers.tick(220);
      await new Promise((r) => setImmediate(r));
      assert.equal(chunks.length, 0);
      writer.enqueue(new Uint8Array(1536));
      await start;
      assert.equal(chunks.length, 7680);
      writer.close();
      await result;
    }
  );
  await t.test(
    'a thin first packet gets one extra burst and increases only this player’s next buffer',
    async (t) => {
      const before = Object.getOwnPropertyDescriptor(
        globalThis,
        'ManagedMediaSource'
      );
      Object.defineProperty(globalThis, 'ManagedMediaSource', {
        value: TestSource,
        configurable: true,
      });
      t.after(() => {
        if (before)
          Object.defineProperty(globalThis, 'ManagedMediaSource', before);
        else Reflect.deleteProperty(globalThis, 'ManagedMediaSource');
      });
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const { response, writer, start, options } = setup();
      const result = playSpeech(response, options);
      const burst = new Uint8Array(1536);
      burst.set([255, 243, 200, 196]);
      writer.enqueue(burst);
      await new Promise((r) => setImmediate(r));
      t.mock.timers.tick(400);
      t.mock.timers.tick(70);
      await new Promise((r) => setImmediate(r));
      assert.equal(chunks.length, 0);
      t.mock.timers.tick(330);
      await start;
      assert.equal(chunks.length, 1536);
      writer.close();
      await result;
      const prior = audio;
      const next = setup();
      audio = prior;
      const second = playSpeech(next.response, options);
      const larger = new Uint8Array(7680);
      larger.set(burst);
      next.writer.enqueue(larger);
      await new Promise((r) => setImmediate(r));
      assert.equal(chunks.length, 0);
      next.writer.enqueue(new Uint8Array(3072));
      next.writer.close();
      await second;
      assert.equal(chunks.length, 10752);
    }
  );
  await t.test(
    'an isolated HTTP burst waits for fresh audio on managed playback, bounded at 540 ms',
    async (t) => {
      const before = Object.getOwnPropertyDescriptor(
        globalThis,
        'ManagedMediaSource'
      );
      Object.defineProperty(globalThis, 'ManagedMediaSource', {
        value: TestSource,
        configurable: true,
      });
      t.after(() => {
        if (before)
          Object.defineProperty(globalThis, 'ManagedMediaSource', before);
        else Reflect.deleteProperty(globalThis, 'ManagedMediaSource');
      });
      t.mock.timers.enable({ apis: ['setTimeout'] });
      let clock = 0;
      t.mock.method(performance, 'now', () => clock);
      for (const replenished of [true, false]) {
        const { response, writer, start, options } = setup();
        response.headers.set('X-Aitalk-Buffer', 'standby');
        const result = playSpeech(response, options);
        const burst = new Uint8Array(7680);
        burst.set([255, 243, 200, 196]);
        writer.enqueue(burst);
        await new Promise((r) => setImmediate(r));
        assert.equal(chunks.length, 0);
        if (replenished) {
          clock += 50;
          writer.enqueue(Uint8Array.of(5, 6));
        } else {
          t.mock.timers.tick(400);
          t.mock.timers.tick(139);
          await new Promise((r) => setImmediate(r));
          assert.equal(chunks.length, 0);
          t.mock.timers.tick(1);
        }
        await start;
        assert.equal(chunks.length, replenished ? 7682 : 7680);
        writer.close();
        await result;
      }
    }
  );
  revoked.mock.resetCalls();
  await t.test(
    'plays the first chunk before EOF and caches one complete clip',
    async () => {
      const { cache, start, options, writer, response } = setup();
      const result = playSpeech(response, options);
      writer.enqueue(Uint8Array.of(1, 2));
      await start;
      assert.deepEqual(chunks, [1, 2]);
      assert.equal(cache.length, 0);
      assert.equal(audio.playbackRate, 0.8);
      writer.enqueue(Uint8Array.of(3));
      writer.close();
      await result;
      assert.deepEqual(chunks, [1, 2, 3]);
      assert.equal(cache.length, 1);
      assert.equal(cache[0].size, 3);
      assert.equal(audio.disableRemotePlayback, false);
      assert.equal(revoked.mock.callCount(), 1);
      await playSpeech(cache[0], options);
      assert.equal(cache.length, 1);
      assert.equal(audio.plays, 2);
    }
  );
  await t.test(
    'late first packets keep streaming instead of waiting for EOF',
    async (t) => {
      t.mock.timers.enable({ apis: ['setTimeout'] });
      const { options, writer, response, start } = setup();
      const playing = playSpeech(response, options);
      t.mock.timers.tick(4200);
      writer.enqueue(Uint8Array.of(1, 2));
      await start;
      assert.deepEqual(chunks, [1, 2]);
      writer.enqueue(Uint8Array.of(3));
      writer.close();
      await playing;
      assert.equal(audio.plays, 1);
    }
  );
  await t.test(
    'a silent streaming decoder switches to the downloaded clip',
    async () => {
      const { options, writer, response, cache } = setup();
      const original = audio.play.bind(audio);
      audio.play = async () => {
        if (audio.src === 'blob:stream') return;
        await original();
      };
      writer.enqueue(Uint8Array.of(1, 2, 3));
      writer.close();
      const played = playSpeech(response, options);
      await played;
      assert.equal(cache.length, 1);
      assert.equal(audio.plays, 1);
    }
  );
  await t.test(
    'uses the original bytes when a decoder rejects the stream before playback',
    async () => {
      const { options, writer, response, cache } = setup();
      rejectStream = true;
      writer.enqueue(Uint8Array.of(1));
      writer.close();
      await playSpeech(response, options);
      assert.equal(audio.plays, 2);
      assert.equal(cache[0].size, 1);
    }
  );
  await t.test(
    'interruption during a read never replays or caches the fragment',
    async () => {
      const { options, writer, response, start, abort, cache } = setup();
      const result = playSpeech(response, options);
      writer.enqueue(Uint8Array.of(1));
      await start;
      abort.abort();
      await assert.rejects(result, { name: 'AbortError' });
      writer.close();
      assert.equal(audio.plays, 1);
      assert.equal(cache.length, 0);
      assert.equal(audio.src, '');
    }
  );
  await t.test(
    'a late network error cannot restart a spoken reply',
    async () => {
      const { options, writer, response, start, cache } = setup();
      const result = playSpeech(response, options);
      writer.enqueue(Uint8Array.of(1));
      await start;
      writer.error(new Error('interrupted'));
      await assert.rejects(result, /interrupted/);
      assert.equal(audio.plays, 1);
      assert.equal(cache.length, 0);
    }
  );

  await t.test(
    'a decoder failure resumes the complete local clip at the last heard position',
    async () => {
      const { options, writer, response, start, cache } = setup();
      const positions: number[] = [];
      const original = audio.play.bind(audio);
      audio.play = async () => {
        positions.push(audio.currentTime);
        await original();
      };
      const playing = playSpeech(response, options);
      writer.enqueue(Uint8Array.of(1, 2));
      await start;
      audio.currentTime = 1.25;
      audio.error = { code: 3 };
      audio.dispatchEvent(new Event('error'));
      writer.enqueue(Uint8Array.of(3));
      writer.close();
      await playing;
      assert.deepEqual(positions, [0, 1.25]);
      assert.equal(cache[0].size, 3);
    }
  );
  await t.test(
    'a stale error without a current MediaError cannot interrupt a new utterance',
    async () => {
      const { options, writer, response, start } = setup();
      const playing = playSpeech(response, options);
      writer.enqueue(Uint8Array.of(1, 2));
      await start;
      audio.dispatchEvent(new Event('error'));
      writer.close();
      await playing;
      assert.equal(audio.plays, 1);
    }
  );

  await t.test(
    'autoplay rejection still caches the paid response for a manual tap',
    async () => {
      const { options, writer, response, cache } = setup();
      audio.play = async () => {
        throw new DOMException('Tap required', 'NotAllowedError');
      };
      writer.enqueue(Uint8Array.of(3, 4));
      writer.close();
      await assert.rejects(playSpeech(response, options), {
        name: 'NotAllowedError',
      });
      assert.equal(cache[0].size, 2);
    }
  );

  await t.test(
    'an old ended event cannot complete a new clip while it is loading',
    async () => {
      const { options } = setup();
      audio.play = async () => {};
      const playing = playSpeech(new Blob(['clip']), options);
      audio.dispatchEvent(new Event('ended'));
      assert.equal(audio.src, 'blob:file');
      audio.dispatchEvent(new Event('playing'));
      audio.ended = false;
      audio.dispatchEvent(new Event('ended'));
      assert.equal(audio.src, 'blob:file');
      audio.ended = true;
      audio.dispatchEvent(new Event('ended'));
      await playing;
      assert.equal(audio.src, '');
    }
  );
});

test('a blocked cache cannot prevent speech, and immediate hits still win', async () => {
  const clip = new Blob(['clip']);
  assert.equal(
    await lookupSpeech(Promise.resolve('key'), async () => clip),
    clip
  );
  assert.equal(
    await lookupSpeech(Promise.resolve('key'), () => new Promise(() => {})),
    null
  );
});

test('a local MP3 can start before the first network packet', async () => {
  const cancelled = Promise.withResolvers<void>();
  const stream = new Response(
    new ReadableStream({
      cancel() {
        cancelled.resolve();
      },
    })
  );
  const hit = new Blob(['audio'], { type: 'audio/mpeg' });
  assert.equal(await preferCachedSpeech(stream, Promise.resolve(hit)), hit);
  await cancelled.promise;
});
test('first audio wins a stalled cache read with all frames and buffering hints intact', async () => {
  const stream = new Response(Uint8Array.of(1, 2, 3), {
    headers: { 'X-Aitalk-Buffer': 'standby' },
  });
  const result = await preferCachedSpeech(stream, new Promise(() => {}));
  assert.equal(result, stream);
  assert.equal(stream.headers.get('X-Aitalk-Buffer'), 'standby');
  assert.deepEqual(
    new Uint8Array(await result.arrayBuffer()),
    Uint8Array.of(1, 2, 3)
  );
});
test('cache errors or empty recordings do not discard streamed speech', async () => {
  for (const cached of [Promise.resolve(new Blob([])), Promise.resolve(null)]) {
    const stream = new Response('audio');
    assert.equal(await preferCachedSpeech(stream, cached), stream);
    assert.equal(await stream.text(), 'audio');
  }
});

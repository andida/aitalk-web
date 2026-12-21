import assert from 'node:assert/strict';
import test from 'node:test';

import { packVoice, unpackVoice } from './voice-framing';
import { readVoiceResponse, voiceResponse } from './voice-turn';

test('HTTP restores arbitrary split or coalesced packets including binary, JSON and UTF-8', async () => {
  const bytes = Uint8Array.from({ length: 30001 }, (_, i) => i % 256);
  const packed = packVoice(
    voiceResponse(
      '咖啡',
      async (line) => {
        line('Hot?');
        return { reply: 'Hot?' };
      },
      'error',
      async () => new Response(bytes),
      [],
      { binary: true }
    )
  );
  const wire = new Uint8Array(await packed.arrayBuffer());
  assert.ok(wire.length < bytes.length + 250);
  for (const stride of [3, 103, wire.length]) {
    let offset = 0;
    const response = unpackVoice(
      new Response(
        new ReadableStream({
          pull(c) {
            if (offset >= wire.length) return c.close();
            c.enqueue(wire.subarray(offset, offset + stride));
            offset += stride;
          },
        }),
        { headers: packed.headers }
      )
    );
    let audio!: Promise<ArrayBuffer>;
    const { text, reply } = await readVoiceResponse(response, (line, clip) => {
      assert.equal(line, 'Hot?');
      audio = clip!.arrayBuffer();
    });
    assert.equal(text, '咖啡');
    assert.equal((await reply)?.reply, 'Hot?');
    assert.deepEqual(new Uint8Array(await audio), bytes);
  }
});
test('a partial, zero or oversized voice frame cannot complete playback', async () => {
  for (const bytes of [
    [0, 0],
    [0, 0, 0, 3, 1],
    [0, 0, 0, 0],
    [255, 255, 255, 255],
  ]) {
    const response = unpackVoice(
      new Response(Uint8Array.from(bytes), {
        headers: { 'X-Aitalk-Audio': 'framed-v1' },
      })
    );
    await assert.rejects(response.arrayBuffer(), /voice packet/);
  }
});
test('an older backup server can still return ordinary NDJSON', () => {
  const response = new Response('{"text":"hi"}\n');
  assert.equal(unpackVoice(response), response);
});
test('voice framing passes the transcript through while the tutor is still working', async () => {
  const result = Promise.withResolvers<{ reply: string }>();
  const response = unpackVoice(
    packVoice(
      voiceResponse('hi', () => result.promise, 'failed', undefined, [], {
        binary: true,
      })
    )
  );
  const { text, reply } = await readVoiceResponse(response);
  assert.equal(text, 'hi');
  result.resolve({ reply: 'welcome' });
  assert.equal((await reply)?.reply, 'welcome');
});

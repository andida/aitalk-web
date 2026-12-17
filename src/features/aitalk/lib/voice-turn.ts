import type { TutorResult } from '../tutor-turn';
import type { PracticeMessage } from '../types';

export function compactHistory(messages: PracticeMessage[]) {
  return messages
    .filter(({ role }) => role === 'assistant' || role === 'user')
    .slice(-100)
    .map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));
}

// Two frames per turn. The transcript can be displayed while the tutor is
// still working. Never auto-repeat a paid turn if the second frame is lost.
export function voiceResponse(
  text: string,
  reply: () => Promise<TutorResult>,
  failure: string
) {
  const encoder = new TextEncoder();
  const frame = (data: unknown) => encoder.encode(JSON.stringify(data) + '\n');
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(frame({ text }));
      const result = await reply().catch(() => ({ error: failure }));
      if (cancelled) return;
      controller.enqueue(frame(result));
      controller.close();
    },
    cancel() {
      cancelled = true;
    },
  });
  return new Response(stream, {
    headers: {
      'Cache-Control': 'private, no-store, no-transform',
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}

export async function readVoiceResponse(
  response: Response
): Promise<{ text: string; reply?: Promise<TutorResult> }> {
  if (!response.headers.get('content-type')?.includes('application/x-ndjson')) {
    const data = await response.json();
    return { text: typeof data?.text === 'string' ? data.text.trim() : '' };
  }
  if (!response.body) throw new Error('Empty voice response');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  async function nextFrame() {
    while (!buffer.includes('\n')) {
      const { done, value } = await reader.read();
      if (done) throw new Error('Interrupted voice turn');
      buffer += decoder.decode(value, { stream: true });
    }
    const offset = buffer.indexOf('\n');
    const line = buffer.slice(0, offset);
    buffer = buffer.slice(offset + 1);
    return JSON.parse(line);
  }
  try {
    const { text } = await nextFrame();
    if (typeof text !== 'string' || !text.trim())
      throw new Error('Missing transcript');
    const reply = nextFrame()
      .then((frame) => {
        if (
          !frame ||
          (typeof frame.reply !== 'string' && typeof frame.error !== 'string')
        )
          throw new Error('Invalid tutor response');
        return frame as TutorResult;
      })
      .finally(() => reader.releaseLock());
    return { text, reply };
  } catch (error) {
    reader.releaseLock();
    throw error;
  }
}

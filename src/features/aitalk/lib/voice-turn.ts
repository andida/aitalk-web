import type { TutorResult } from '../tutor-turn';
import type { PracticeMessage } from '../types';

export function compactHistory(messages: PracticeMessage[]) {
  return messages
    .filter(({ role }) => role === 'assistant' || role === 'user')
    .slice(-100)
    .map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));
}

// First the transcript, then at most one speakable turn, then the final
// validated result with suggestions and progress. Older servers omit the line.
export function voiceResponse(
  text: string,
  reply: (onLine: (line: string) => void) => Promise<TutorResult>,
  failure: string
) {
  const encoder = new TextEncoder();
  const frame = (data: unknown) => encoder.encode(JSON.stringify(data) + '\n');
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(frame({ text }));
      let sent = false;
      const result = await reply((line) => {
        if (cancelled || sent || !line.trim()) return;
        sent = true;
        controller.enqueue(frame({ line }));
      }).catch(() => ({ error: failure }));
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

function frames(response: Response) {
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
  return { nextFrame, close: () => reader.releaseLock() };
}

export async function readAgentResult(
  response: Response,
  onLine: (line: string) => void
) {
  const { nextFrame, close } = frames(response);
  try {
    let frame = await nextFrame();
    if (typeof frame?.line === 'string') {
      onLine(frame.line);
      frame = await nextFrame();
    }
    if (!frame?.result || typeof frame.result !== 'object')
      throw new Error('Missing tutor result');
    return frame.result as Record<string, unknown>;
  } finally {
    close();
  }
}

export async function readVoiceResponse(
  response: Response,
  onLine?: (line: string) => void
): Promise<{ text: string; reply?: Promise<TutorResult> }> {
  if (!response.headers.get('content-type')?.includes('application/x-ndjson')) {
    const data = await response.json();
    return { text: typeof data?.text === 'string' ? data.text.trim() : '' };
  }
  const { nextFrame, close } = frames(response);
  try {
    const { text } = await nextFrame();
    if (typeof text !== 'string' || !text.trim())
      throw new Error('Missing transcript');
    const reply = nextFrame()
      .then((frame) => {
        if (typeof frame?.line !== 'string') return frame;
        onLine?.(frame.line);
        return nextFrame();
      })
      .then((frame) => {
        if (
          !frame ||
          (typeof frame.reply !== 'string' && typeof frame.error !== 'string')
        )
          throw new Error('Invalid tutor response');
        return frame as TutorResult;
      })
      .finally(close);
    return { text, reply };
  } catch (error) {
    close();
    throw error;
  }
}

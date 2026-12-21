import type { TutorResult } from '../tutor-turn';
import type { PracticeMessage } from '../types';

export function compactHistory(messages: PracticeMessage[]) {
  return messages
    .filter(({ role }) => role === 'assistant' || role === 'user')
    .slice(-100)
    .map(({ role, content }) => ({ role, content: content.slice(0, 4000) }));
}

type ModelTimes = { setup: number; first: number | null; line: number };
export type TutorLineHandler = (line: string, times?: ModelTimes) => void;
type VoiceTimes = {
  model?: ModelTimes;
  line: number;
  audio?: number;
  input?: number;
};

// Only forward bounded, numeric intervals supplied by the tutor.
function modelTimes(value: unknown): ModelTimes | undefined {
  if (!value || typeof value !== 'object') return;
  const { setup, first, line } = value as ModelTimes;
  const valid = (n: number) => Number.isInteger(n) && n >= 0 && n <= 65000;
  if (
    valid(setup) &&
    valid(line) &&
    (first === null || (valid(first) && first <= line))
  )
    return { setup, first, line };
}

type Synthesize = (line: string, signal: AbortSignal) => Promise<Response>;

// Multiplex only when requested. The grade and the last MP3 chunk can
// arrive in either order, so each has its own terminal frame.
async function writeSpeech(
  synthesize: Synthesize,
  line: string,
  signal: AbortSignal,
  send: (frame: unknown) => void,
  binary: boolean,
  packetSize: number,
  times?: VoiceTimes
) {
  try {
    const started = Date.now();
    const response = await synthesize(line, signal);
    if (times) {
      const input = response.headers.get('X-Aitalk-Input');
      times.input = input === '2' ? 2 : input === '1' ? 1 : 0;
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      return false;
    }
    const reader = response.body.getReader();
    let size = 0;
    try {
      while (!signal.aborted) {
        const { value, done } = await reader.read();
        if (done) return size > 0;
        if (!value.length) continue;
        if (times && !size) times.audio = Date.now() - started;
        size += value.length;
        if (size > 4 * 1024 * 1024) {
          await reader.cancel();
          return false;
        }
        // WebSocket delivers whole messages. Bound the first half second
        // even when the synthesizer coalesces several MP3 frames, so a
        // slow link can feed the decoder before the entire burst arrives.
        for (let i = 0; i < value.length; ) {
          const offset = size - value.length + i;
          const limit = binary && offset < 8192 ? 1536 : packetSize;
          const chunk = value.subarray(i, i + limit);
          i += chunk.length;
          if (binary) {
            // Zero marks an MP3 message in the socket-only stream. Keep
            // each original MP3 byte, even when a packet begins with JSON.
            const packet = new Uint8Array(chunk.length + 1);
            packet.set(chunk, 1);
            send(packet);
          } else send({ audio: btoa(String.fromCharCode(...chunk)) });
        }
      }
    } finally {
      reader.releaseLock();
    }
  } catch {
    // An audio failure must not discard the transcript or grading.
  }
  return false;
}

export function voiceResponse(
  text: string,
  reply: (onLine: TutorLineHandler) => Promise<TutorResult>,
  failure: string,
  synthesize?: Synthesize,
  history: ReadonlyArray<Pick<PracticeMessage, 'role' | 'content'>> = [],
  options: { binary?: boolean; standby?: boolean; onFinish?: () => void } = {}
) {
  const encoder = new TextEncoder();
  const frame = (data: unknown) => encoder.encode(JSON.stringify(data) + '\n');
  const playback = new AbortController();
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      controller.enqueue(frame({ text }));
      let sent = false;
      let audio: Promise<void> | undefined;
      const send = (value: unknown) => {
        if (!cancelled)
          controller.enqueue(
            value instanceof Uint8Array ? value : frame(value)
          );
      };
      const started = Date.now();
      const result = await reply((line, model) => {
        if (cancelled || sent || !line.trim()) return;
        sent = true;
        // A repeated line may already be in the browser's voice-specific
        // cache. Let the client resolve it before paying for another clip.
        if (
          !synthesize ||
          history.some(
            (message) =>
              message.role === 'assistant' && message.content === line
          )
        )
          return send({ line });
        const times: VoiceTimes | undefined = options.binary
          ? { line: Date.now() - started, model }
          : undefined;
        send({ line, spoken: true, standby: options.standby });
        audio = writeSpeech(
          synthesize,
          line,
          playback.signal,
          send,
          options.binary === true,
          options.standby ? 1536 : 12288,
          times
        ).then((audioEnd) => send({ audioEnd, times }));
      }).catch(() => ({ error: failure }));
      if (cancelled) return;
      send(result);
      if (audio) await audio;
      if (!cancelled) {
        controller.close();
        options.onFinish?.();
      }
    },
    cancel() {
      cancelled = true;
      playback.abort();
      options.onFinish?.();
    },
  });
  return new Response(stream, {
    headers: {
      'Cache-Control': 'private, no-store, no-transform',
      'Content-Type': 'application/x-ndjson; charset=utf-8',
      'X-Content-Type-Options': 'nosniff',
      ...(options.binary ? { 'X-Aitalk-Audio': 'binary' } : {}),
    },
  });
}

function frames(response: Response) {
  if (!response.body) throw new Error('Empty voice response');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  // Only local WebSocket adapters preserve one message per enqueue.
  // HTTP responses always use the incremental text parser.
  const binary = response.headers.get('X-Aitalk-Audio') === 'binary';
  let buffer = '';
  async function nextFrame() {
    while (!buffer.includes('\n')) {
      const { done, value } = await reader.read();
      if (done) throw new Error('Interrupted voice turn');
      if (binary && value[0] === 0) {
        if (buffer || value.length < 2 || value.length > 12289)
          throw new Error('Invalid MP3 packet');
        return { audio: value.subarray(1) };
      }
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
  onLine: TutorLineHandler
) {
  const { nextFrame, close } = frames(response);
  try {
    let frame = await nextFrame();
    if (typeof frame?.line === 'string') {
      onLine(frame.line, modelTimes(frame.durations));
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
  onLine?: (line: string, audio?: Response) => void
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
    const reply = new Promise<TutorResult>((resolve, reject) => {
      // Drain independently of playback. Stopping a clip must not prevent
      // the final grade from reaching the active turn.
      let audio: ReadableStreamDefaultController<Uint8Array> | undefined;
      async function readTurn() {
        let frame = await nextFrame();
        let graded = false;
        let streaming = false;
        if (typeof frame?.line === 'string') {
          streaming = frame.spoken === true;
          if (streaming && onLine) {
            const body = new ReadableStream<Uint8Array>({
              start(controller) {
                audio = controller;
              },
              cancel() {
                audio = undefined;
              },
            });
            onLine(
              frame.line,
              new Response(body, {
                headers: {
                  'Content-Type': 'audio/mpeg',
                  ...(frame.standby === true
                    ? { 'X-Aitalk-Buffer': 'standby' }
                    : {}),
                },
              })
            );
          } else onLine?.(frame.line);
          frame = await nextFrame();
        }
        for (;;) {
          if (streaming && frame?.audio instanceof Uint8Array) {
            audio?.enqueue(frame.audio);
          } else if (streaming && typeof frame?.audio === 'string') {
            if (audio)
              audio.enqueue(
                Uint8Array.from(atob(frame.audio), (c) => c.charCodeAt(0))
              );
          } else if (streaming && typeof frame?.audioEnd === 'boolean') {
            if (frame.audioEnd) audio?.close();
            else audio?.error(new Error('Tutor audio unavailable'));
            audio = undefined;
            streaming = false;
          } else if (
            !graded &&
            (typeof frame?.reply === 'string' ||
              typeof frame?.error === 'string')
          ) {
            graded = true;
            resolve(frame as TutorResult);
          } else throw new Error('Invalid tutor response');
          if (graded && !streaming) return;
          frame = await nextFrame();
        }
      }
      void readTurn()
        .catch((error) => {
          audio?.error(error);
          reject(error);
        })
        .finally(close);
    });
    return { text, reply };
  } catch (error) {
    close();
    throw error;
  }
}

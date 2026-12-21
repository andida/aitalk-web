import { unpackVoice } from './voice-framing';

// One in-memory window in a session-bound standby object. Each chunk here
// is one complete length-prefixed frame, before HTTP splits or merges it.
export class VoiceRecovery {
  private frames: Uint8Array[] | undefined = [];
  private bytes = 0;
  private ended = false;
  private resumed = false;
  private joined = false;
  private sinks = new Set<ReadableStreamDefaultController<Uint8Array>>();
  private readonly headers: Headers;
  readonly drained: Promise<void>;

  constructor(response: Response) {
    this.headers = new Headers(response.headers);
    this.headers.set('X-Aitalk-Recovery', '1');
    this.drained = this.pump(response.body!.getReader());
  }

  private async pump(reader: ReadableStreamDefaultReader<Uint8Array>) {
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (this.frames) {
          this.bytes += value.length;
          if (this.bytes > 512 * 1024 || this.frames.length >= 2048)
            this.frames = undefined;
          else this.frames.push(value);
        }
        for (const sink of this.sinks) sink.enqueue(value);
      }
      this.ended = true;
      for (const sink of this.sinks) sink.close();
    } catch {
      this.frames = undefined;
      for (const sink of this.sinks)
        sink.error(new Error('Voice source failed'));
    } finally {
      this.sinks.clear();
      reader.releaseLock();
    }
  }

  private stream(from: number) {
    let sink: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start: (controller) => {
        sink = controller;
        for (const frame of this.frames?.slice(from) ?? [])
          controller.enqueue(frame);
        if (this.ended) controller.close();
        else this.sinks.add(controller);
      },
      cancel: () => {
        this.sinks.delete(sink);
      },
    });
    const headers = new Headers(this.headers);
    headers.set('X-Aitalk-From', String(from));
    return new Response(body, { headers });
  }

  initial() {
    return this.stream(0);
  }

  // One additional reader can bypass stalled response headers. Keep the
  // replay window intact for a later cut in the actual audio stream.
  join() {
    if (this.joined || this.resumed || !this.frames) return;
    this.joined = true;
    return this.stream(0);
  }

  resume(from: number) {
    if (
      this.resumed ||
      !this.frames ||
      !Number.isSafeInteger(from) ||
      from < 0 ||
      from > this.frames.length
    )
      return;
    this.resumed = true;
    const response = this.stream(from);
    this.frames = undefined;
    return response;
  }
}

// A read-only request can overtake the original upload on a second
// connection. Hold at most one reader on an existing preparation. This
// never creates a turn, submits text or extends the preparation deadline.
export class EarlyVoiceReader {
  private waiting = false;
  private finish?: (response?: Response) => void;

  wait(): Promise<Response | undefined> | undefined {
    if (this.waiting) return;
    this.waiting = true;
    return new Promise((resolve) => {
      const timer = setTimeout(() => this.release(), 2400);
      this.finish = (response) => {
        clearTimeout(timer);
        resolve(response);
      };
    });
  }

  release(recovery?: VoiceRecovery) {
    this.finish?.(recovery?.join());
    this.finish = undefined;
  }
}

// Only count whole packets. A cut inside an MP3 or length field must
// restart at the beginning of that packet, never the start of the clip.
export function recoverVoice(
  response: Response,
  signal: AbortSignal,
  resume: (from: number) => Promise<Response>
) {
  const supported = (r: Response) =>
    r.ok &&
    r.body &&
    r.headers.get('X-Aitalk-Audio') === 'framed-v1' &&
    r.headers.get('X-Aitalk-Recovery') === '1';
  const decoded = unpackVoice(response);
  if (!supported(response)) return decoded;
  let reader = decoded.body!.getReader();
  let delivered = 0;
  let attempted = false;
  let cancelled = false;
  let spoken = false;
  let graded = false;
  const decoder = new TextDecoder();
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      for (;;) {
        const part = await reader.read().catch(() => null);
        if (cancelled) return;
        signal.throwIfAborted();
        if (part && !part.done) {
          const packet = part.value;
          if (packet[0] !== 0) {
            const frame = JSON.parse(decoder.decode(packet));
            if (frame.spoken === true) spoken = true;
            if (typeof frame.audioEnd === 'boolean') spoken = false;
            if (
              typeof frame.reply === 'string' ||
              typeof frame.error === 'string'
            )
              graded = true;
          }
          delivered++;
          controller.enqueue(packet);
          return;
        }
        reader.releaseLock();
        if (graded && !spoken) return controller.close();
        if (attempted) throw new Error('Voice recovery interrupted');
        attempted = true;
        const next = await resume(delivered);
        if (
          cancelled ||
          signal.aborted ||
          !supported(next) ||
          next.headers.get('X-Aitalk-From') !== String(delivered)
        ) {
          void next.body?.cancel().catch(() => undefined);
          if (cancelled) return;
          throw new Error('Voice recovery unavailable');
        }
        reader = unpackVoice(next).body!.getReader();
      }
    },
    cancel() {
      cancelled = true;
      if (reader) void reader.cancel().catch(() => undefined);
    },
  });
  return new Response(body, { headers: decoded.headers });
}

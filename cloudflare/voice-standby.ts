import type { VoiceBindings } from '../src/features/aitalk/http-turn';
import { packVoice } from '../src/features/aitalk/lib/voice-framing';
import {
  EarlyVoiceReader,
  VoiceRecovery,
} from '../src/features/aitalk/lib/voice-recovery';
import {
  prepareVoiceTurn,
  setup,
  utterance,
  voiceIdentity,
} from './voice-channel';

interface Namespace {
  idFromName(name: string): unknown;
  get(id: unknown): { fetch(request: Request): Promise<Response> };
}

function empty(status: number, headers = new Headers()) {
  headers.set('Cache-Control', 'private, no-store');
  return new Response(null, { status, headers });
}

// A recording has its own ephemeral object. A leaked handle alone is
// useless, even across two sessions of the same account.
export async function handleStandby(request: Request, namespace: Namespace) {
  const { headers, method } = request;
  const { origin } = new URL(request.url);
  const nonce = headers.get('X-Aitalk-Standby');
  if (
    method !== 'POST' ||
    !origin.startsWith('https://') ||
    headers.get('Origin') !== origin ||
    headers.get('sec-fetch-site') === 'cross-site' ||
    headers.get('X-Aitalk-Turn') !== '2' ||
    !nonce ||
    !/^[a-f0-9-]{36}$/.test(nonce)
  )
    return empty(403);
  const cookies = headers
    .get('cookie')
    ?.split(';')
    .map((s) => s.trim())
    .filter((s) => /^sb-[\w-]+-auth-token(?:\.\d+)?=/.test(s))
    .sort();
  if (!cookies?.length) return empty(401);
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify([nonce, cookies]))
  );
  const name = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
  return namespace.get(namespace.idFromName(name)).fetch(request);
}

// No storage writes. The slot holds only the same authenticated preparation
// as an open socket. Losing this object before commit is a safe cache miss.
export class VoiceStandby {
  private pending?: Promise<((text: string) => Response) | undefined>;
  private readonly controller = new AbortController();
  private timer?: ReturnType<typeof setTimeout>;
  private claimed = false;
  private recovery?: VoiceRecovery;
  private readonly early = new EarlyVoiceReader();
  constructor(
    private readonly state: { waitUntil(promise: Promise<void>): void },
    private readonly env: VoiceBindings
  ) {}
  private stop = () => {
    clearTimeout(this.timer);
    this.early.release();
    this.pending = undefined;
    this.controller.abort();
  };
  async fetch(request: Request) {
    const phase = request.headers.get('X-Aitalk-Phase');
    if (phase === 'join' || phase === 'resume') {
      if (
        phase === 'join' &&
        (request.headers.get('X-Aitalk-From') !== '0' ||
          request.headers.get('X-Aitalk-Recovery') !== '1' ||
          request.headers.get('X-Aitalk-Audio') !== 'framed-v1' ||
          (request.body && request.headers.get('Content-Length') !== '0'))
      )
        return empty(400);
      const from = request.headers.get('X-Aitalk-From');
      if (!from || !/^\d{1,4}$/.test(from)) return empty(400);
      if (phase === 'join' && !this.claimed && this.pending)
        return (await this.early.wait()) ?? empty(410);
      // A client may lose the commit response before authentication
      // finishes. Only join a claimed turn, never create one here.
      if (!this.recovery && this.claimed && from === '0') await this.pending;
      if (phase === 'join') return this.recovery?.join() ?? empty(410);
      return this.recovery?.resume(Number(from)) ?? empty(410);
    }
    if (this.claimed) return empty(409);
    // Never pass a transcript to the tutor or extend the slot's lifetime.
    if (phase === 'check')
      return empty(this.pending && !this.controller.signal.aborted ? 204 : 410);
    if (phase === 'cancel') {
      this.stop();
      return empty(204);
    }
    const limit = phase === 'prepare' ? 512000 : 24576;
    if (!request.body || Number(request.headers.get('Content-Length')) > limit)
      return empty(413);
    const reader = request.body.getReader();
    const decoder = new TextDecoder();
    let raw = '';
    let bytes = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > limit) {
        void reader.cancel().catch(() => undefined);
        return empty(413);
      }
      raw += decoder.decode(value, { stream: true });
    }
    let data: unknown;
    try {
      data = JSON.parse(raw + decoder.decode());
    } catch {
      return empty(400);
    }
    if (this.claimed) return empty(409);
    const { signal } = this.controller;
    if (phase === 'prepare') {
      const parsed = setup.safeParse(data);
      if (!parsed.success) return empty(400);
      if (this.pending || signal.aborted) return empty(409);
      this.timer = setTimeout(this.stop, 65000);
      const headers = new Headers();
      this.pending = voiceIdentity(request, headers, {
        service: this.env.COURSE_TUTOR,
        signal,
      })
        .then((identity) => {
          if (!identity || signal.aborted || headers.has('Set-Cookie')) return;
          const packed = request.headers.get('X-Aitalk-Audio') === 'framed-v1';
          const respond = prepareVoiceTurn(
            identity,
            parsed.data,
            this.env,
            signal,
            { binary: packed, standby: true, onFinish: this.stop }
          );
          return packed ? (text: string) => packVoice(respond(text)) : respond;
        })
        .catch(() => undefined);
      // The commit can join in-flight authentication for short utterances.
      // Finish this request only after forwarding any refreshed cookies.
      const ready = await this.pending;
      if (!ready) this.stop();
      else if (request.headers.get('X-Aitalk-Audio') === 'framed-v1')
        headers.set('X-Aitalk-Recovery', '1');
      return empty(ready ? 204 : 401, headers);
    }
    if (phase !== 'commit') return empty(400);
    const parsed = utterance.safeParse(data);
    if (!parsed.success) return empty(400);
    this.claimed = true;
    const respond = await this.pending;
    if (!respond || signal.aborted) {
      this.stop();
      return empty(409, new Headers({ 'X-Aitalk-Not-Sent': '1' }));
    }
    clearTimeout(this.timer);
    this.timer = setTimeout(this.stop, 44000);
    const response = respond(parsed.data.text);
    if (
      request.headers.get('X-Aitalk-Recovery') !== '1' ||
      response.headers.get('X-Aitalk-Audio') !== 'framed-v1'
    )
      return response;
    const recovery = new VoiceRecovery(response);
    this.recovery = recovery;
    this.early.release(recovery);
    this.state.waitUntil(
      recovery.drained.then(() => {
        setTimeout(() => {
          this.recovery = undefined;
        }, 12000);
      })
    );
    return recovery.initial();
  }
}

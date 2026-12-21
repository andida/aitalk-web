import {
  createServerClient,
  parseCookieHeader,
  serializeCookieHeader,
} from '@supabase/ssr';
import { z } from 'zod';

import {
  SUPABASE_ANON_KEY,
  SUPABASE_URL,
} from '../src/features/aitalk/constants';
import { tutorAgentUrl } from '../src/features/aitalk/data';
import {
  httpTutorTurn,
  type VoiceBindings,
} from '../src/features/aitalk/http-turn';
import {
  inlinePlayback,
  playbackVoice,
} from '../src/features/aitalk/inline-playback';
import { prepareAgentRequest } from '../src/features/aitalk/lib/prepared-agent';
import { voiceContext } from '../src/features/aitalk/lib/tutor-input';
import { standbySpeechFormat } from '../src/features/aitalk/lib/tutor-speech';
import { voiceResponse } from '../src/features/aitalk/lib/voice-turn';
import { prepareTutorTurn } from '../src/features/aitalk/tutor-turn';

export const setup = voiceContext.extend({ playback: playbackVoice });
export const utterance = z
  .object({ text: z.string().trim().min(1).max(4000) })
  .strict();
type Pair = { 0: WebSocket; 1: WebSocket & { accept(): void } };
declare const WebSocketPair: new () => Pair;

function voiceClient(request: Request, setCookie: (value: string) => void) {
  const cookies = parseCookieHeader(request.headers.get('Cookie') || '').map(
    ({ name, value }) => ({ name, value: value ?? '' })
  );
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => cookies,
      setAll: (values) => {
        for (const { name, value, options } of values)
          setCookie(serializeCookieHeader(name, value, options));
      },
    },
  });
}

export async function handleHttpTurn(request: Request, env: VoiceBindings) {
  const cookies: string[] = [];
  const response = await httpTutorTurn(
    request,
    () => voiceClient(request, (cookie) => cookies.push(cookie)),
    () => env
  );
  for (const cookie of cookies) response.headers.append('Set-Cookie', cookie);
  return response;
}

export async function voiceIdentity(
  request: Request,
  headers: Headers,
  standby?: { service: VoiceBindings['COURSE_TUTOR']; signal: AbortSignal }
) {
  const supabase = voiceClient(request, (cookie) =>
    headers.append('Set-Cookie', cookie)
  );
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session?.access_token) return;
  // Both services independently validate the bearer. Only send the opening
  // brace to our internal binding until this gateway has verified the user.
  // Never pre-send a cookie token to a configurable external endpoint.
  const verified = supabase.auth.getUser(session.access_token);
  const url = tutorAgentUrl();
  const configure =
    standby?.service && url === 'https://agent.aitalk.im/course-tutor-agent'
      ? prepareAgentRequest(
          url,
          session.access_token,
          standby.signal,
          standby.service
        )
      : undefined;
  const {
    data: { user },
    error,
  } = await verified;
  if (error || !user || session.user.id !== user.id) return;
  return { supabase, user, session, configure };
}

export function prepareVoiceTurn(
  identity: NonNullable<Awaited<ReturnType<typeof voiceIdentity>>>,
  context: z.infer<typeof setup>,
  env: VoiceBindings,
  signal: AbortSignal,
  {
    binary,
    standby,
    onFinish,
  }: { binary: boolean; standby?: boolean; onFinish?: () => void }
) {
  const { supabase, user, session } = identity;
  const { playback, ...input } = context;
  // Do not submit learner text or start synthesis during preparation.
  const preparation = prepareTutorTurn(
    supabase,
    user,
    {
      ...input,
      text: '',
    },
    {
      token: session.access_token,
      signal,
      service: env.COURSE_TUTOR,
      configure: identity.configure,
    }
  ).catch(() => undefined);
  // The selected socket or HTTP standby may open the speech connection.
  // Do not synthesize anything until the validated reply arrives.
  let speech: ReturnType<typeof inlinePlayback> | undefined;
  const connectSpeech = () =>
    (speech ??= inlinePlayback(
      playback,
      session.access_token,
      signal,
      env,
      standby ? standbySpeechFormat : undefined
    ));
  function warm() {
    // Free conversation has no lesson or plan to authorize. For this
    // authenticated turn, overlap connection setup with the profile read.
    // No learner text, SSML or synthesis is sent during the handshake.
    if (input.conversationMode === 'topic_free') {
      if (!signal.aborted) connectSpeech();
      return;
    }
    void preparation
      .then((prepared) => {
        if (prepared && !('error' in prepared) && !signal.aborted)
          connectSpeech();
      })
      .catch(() => undefined);
  }
  if (standby) warm();
  const respond = (text: string) => {
    // Once the transcript is committed, prepare the output format during
    // inference. The validated dialogue remains the only synthesis input.
    const playbackStream = connectSpeech();
    playbackStream.prime();
    return voiceResponse(
      text,
      async (onLine) => {
        const prepared = await preparation;
        signal.throwIfAborted();
        if (!prepared) throw new Error('Voice preparation failed');
        if ('error' in prepared) return prepared;
        return prepared.reply(text, true, onLine);
      },
      input.locale === 'zh'
        ? '导师暂时无法回复，请重试。'
        : 'The tutor is unavailable. Please try again.',
      playbackStream,
      input.messages,
      { binary, onFinish, standby }
    );
  };
  return Object.assign(respond, { warm });
}

export async function upgradeVoiceTurn(request: Request, env: VoiceBindings) {
  const { origin, searchParams } = new URL(request.url);
  const binary = searchParams.get('audio') === 'binary';
  let canWarm = searchParams.get('warm') === '1';
  if (
    request.method !== 'GET' ||
    request.headers.get('Upgrade')?.toLowerCase() !== 'websocket'
  )
    return new Response(null, { status: 426 });
  if (
    !origin.startsWith('https://') ||
    request.headers.get('Origin') !== origin
  )
    return new Response(null, { status: 403 });

  const headers = new Headers({ 'Cache-Control': 'private, no-store' });
  const identity = await voiceIdentity(request, headers);
  if (!identity) return new Response(null, { status: 401 });

  const { 0: client, 1: server } = new WebSocketPair();
  server.accept();
  let phase: 'setup' | 'ready' | 'sent' | 'closed' = 'setup';
  const controller = new AbortController();
  const { signal } = controller;
  let timeout = setTimeout(stop, 65000);
  let respond: ReturnType<typeof prepareVoiceTurn> | undefined;
  function stop() {
    if (phase === 'closed') return;
    phase = 'closed';
    clearTimeout(timeout);
    controller.abort();
    server.close(1000);
  }
  async function receive(data: unknown) {
    if (typeof data !== 'string') return stop();
    if (phase === 'setup' && data.length <= 128000) {
      respond = prepareVoiceTurn(
        identity!,
        setup.parse(JSON.parse(data)),
        env,
        signal,
        { binary }
      );
      phase = 'ready';
      server.send(canWarm ? 'ready:warm' : 'ready');
      return;
    }
    if (phase !== 'ready' || !respond || data.length > 24576) return stop();
    if (canWarm && data === 'warm') {
      canWarm = false;
      respond.warm();
      return;
    }
    phase = 'sent';
    clearTimeout(timeout);
    timeout = setTimeout(stop, 44000);
    const { text } = utterance.parse(JSON.parse(data));
    const reader = respond(text).body!.getReader();
    const decoder = new TextDecoder();
    const abort = () => void reader.cancel().catch(() => undefined);
    signal.addEventListener('abort', abort, { once: true });
    try {
      while (!signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        // Forward NDJSON without waiting for either the grade or the MP3.
        if (binary && value[0] === 0) server.send(value);
        else server.send(decoder.decode(value, { stream: true }));
      }
      if (!signal.aborted) server.send('done');
    } finally {
      signal.removeEventListener('abort', abort);
      reader.releaseLock();
      stop();
    }
  }
  server.addEventListener('message', (e) => void receive(e.data).catch(stop));
  server.addEventListener('close', stop);
  server.addEventListener('error', stop);
  return new Response(null, {
    status: 101,
    headers,
    webSocket: client,
  } as ResponseInit);
}

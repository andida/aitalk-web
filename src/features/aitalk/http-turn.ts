import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

import { inlinePlayback, playbackVoice } from './inline-playback';
import type { TutorService } from './lib/prepared-agent';
import { voiceContext } from './lib/tutor-input';
import { voiceResponse } from './lib/voice-turn';
import { prepareTutorTurn } from './tutor-turn';

export type VoiceBindings = {
  COURSE_TUTOR?: TutorService;
  AZURE_SPEECH_KEY?: string;
  AZURE_SPEECH_REGION?: string;
};

const typedTurn = voiceContext.extend({
  playback: playbackVoice.optional(),
  text: z.string().trim().min(1).max(4000),
});

// Both entry points enforce identical origin, session and lesson checks.
// The native Worker can stream without passing through the Next adapter.
export async function httpTutorTurn(
  request: Request,
  client: () => Promise<SupabaseClient> | SupabaseClient,
  voiceBindings: () => Promise<VoiceBindings | undefined> | VoiceBindings
) {
  if (
    request.headers.get('X-Aitalk-Turn') !== '2' ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    return new Response(null, { status: 403 });
  if (Number(request.headers.get('content-length')) > 1024 * 1024)
    return new Response(null, { status: 413 });
  const supabase = await client();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return new Response(null, { status: 401 });
  const parsed = typedTurn.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { playback, ...input } = parsed.data;
  const [session, env] = playback
    ? await Promise.all([
        supabase.auth.getSession().then(({ data }) => data.session),
        voiceBindings(),
      ])
    : [];
  if (playback && (!session?.access_token || session.user.id !== user.id))
    return new Response(null, { status: 401 });
  const token = session?.access_token;
  // Start the same speech handshake as a socket turn while the tutor
  // loads. Release it even when the answer is cached or rejected.
  request.signal.throwIfAborted();
  const pending = new AbortController();
  const { signal } = pending;
  const cancel = () => pending.abort();
  request.signal.addEventListener('abort', cancel, { once: true });
  return voiceResponse(
    input.text,
    async (onLine) => {
      // If the microphone socket couldn't connect, still overlap tutor
      // authentication and lesson reads. Cancel unused uploads on rejection.
      const prepared = await prepareTutorTurn(
        supabase,
        user,
        input,
        token && env?.COURSE_TUTOR
          ? { token, service: env.COURSE_TUTOR, signal }
          : undefined
      );
      if ('error' in prepared) return prepared;
      signal.throwIfAborted();
      return prepared.reply(input.text, true, onLine);
    },
    input.locale === 'zh'
      ? '导师暂时无法回复，请重试。'
      : 'The tutor is unavailable. Please try again.',
    playback && token
      ? inlinePlayback(playback, token, signal, env)
      : undefined,
    input.messages,
    {
      onFinish() {
        request.signal.removeEventListener('abort', cancel);
        pending.abort();
      },
    }
  );
}

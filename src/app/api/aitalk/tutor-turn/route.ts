import {
  inlinePlayback,
  playbackVoice,
} from '@/features/aitalk/inline-playback';
import type { TutorService } from '@/features/aitalk/lib/prepared-agent';
import { voiceContext } from '@/features/aitalk/lib/tutor-input';
import { voiceResponse } from '@/features/aitalk/lib/voice-turn';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { prepareTutorTurn } from '@/features/aitalk/tutor-turn';
import { z } from 'zod';

async function voiceBindings() {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const { env } = await getCloudflareContext({ async: true });
    return env as {
      COURSE_TUTOR?: TutorService;
      AZURE_SPEECH_KEY?: string;
      AZURE_SPEECH_REGION?: string;
    };
  } catch {
    // Development and non-Worker hosts retain the standard HTTP path.
    return undefined;
  }
}

const typedTurn = voiceContext.extend({
  playback: playbackVoice.optional(),
  text: z.string().trim().min(1).max(4000),
});

export async function POST(request: Request) {
  if (
    request.headers.get('X-Aitalk-Turn') !== '2' ||
    request.headers.get('sec-fetch-site') === 'cross-site'
  )
    return new Response(null, { status: 403 });
  if (Number(request.headers.get('content-length')) > 1024 * 1024)
    return new Response(null, { status: 413 });
  const supabase = await createAitalkServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user) return new Response(null, { status: 401 });
  const parsed = typedTurn.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const { playback, ...input } = parsed.data;
  const [token, env] = playback
    ? await Promise.all([
        supabase.auth
          .getSession()
          .then(({ data }) => data.session?.access_token),
        voiceBindings(),
      ])
    : [];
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

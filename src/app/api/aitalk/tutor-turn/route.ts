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

async function tutorBinding() {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const { env } = await getCloudflareContext({ async: true });
    return (env as { COURSE_TUTOR?: TutorService }).COURSE_TUTOR;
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
  const [token, service] = playback
    ? await Promise.all([
        supabase.auth
          .getSession()
          .then(({ data }) => data.session?.access_token),
        tutorBinding(),
      ])
    : [];
  return voiceResponse(
    input.text,
    async (onLine) => {
      // If the microphone socket couldn't connect, still overlap tutor
      // authentication and lesson reads. Cancel unused uploads on rejection.
      const pending = new AbortController();
      const { signal } = pending;
      const cancel = () => pending.abort();
      request.signal.throwIfAborted();
      request.signal.addEventListener('abort', cancel, { once: true });
      try {
        const prepared = await prepareTutorTurn(
          supabase,
          user,
          input,
          token && service ? { token, service, signal } : undefined
        );
        if ('error' in prepared) return prepared;
        signal.throwIfAborted();
        return await prepared.reply(input.text, true, onLine);
      } finally {
        request.signal.removeEventListener('abort', cancel);
        pending.abort();
      }
    },
    input.locale === 'zh'
      ? '导师暂时无法回复，请重试。'
      : 'The tutor is unavailable. Please try again.',
    playback && token
      ? inlinePlayback(playback, token, request.signal)
      : undefined,
    input.messages
  );
}

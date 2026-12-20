import {
  inlinePlayback,
  playbackVoice,
} from '@/features/aitalk/inline-playback';
import { voiceContext } from '@/features/aitalk/lib/tutor-input';
import { voiceResponse } from '@/features/aitalk/lib/voice-turn';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { prepareTutorTurn } from '@/features/aitalk/tutor-turn';
import { z } from 'zod';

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
  const token = playback
    ? (await supabase.auth.getSession()).data.session?.access_token
    : undefined;
  return voiceResponse(
    input.text,
    async (onLine) => {
      const prepared = await prepareTutorTurn(supabase, user, input);
      if ('error' in prepared) return prepared;
      if (request.signal.aborted) throw new Error('Cancelled');
      return prepared.reply(input.text, true, onLine);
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

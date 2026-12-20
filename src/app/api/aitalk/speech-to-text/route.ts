import { NextResponse } from 'next/server';
import { readSuggestedReplies } from '@/features/aitalk/lib/suggested-replies';
import {
  prepareAitalkSpeechText,
  resolveAitalkSpeechStyle,
  resolveAitalkVoiceName,
} from '@/features/aitalk/lib/tts';
import { voiceContext } from '@/features/aitalk/lib/tutor-input';
import { voiceResponse } from '@/features/aitalk/lib/voice-turn';
import { requestSpeech } from '@/features/aitalk/speech-request';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { prepareTutorTurn } from '@/features/aitalk/tutor-turn';
import { z } from 'zod';

const playbackVoice = z.object({
  lang: z.string().trim().min(1).max(40),
  name: z.string().max(150),
  style: z.string().max(64),
});

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const STT_AGENT_URL =
  process.env.AITALK_STT_AGENT_URL ||
  process.env.COURSE_TUTOR_AGENT_STT_URL ||
  'https://agent.aitalk.im/speech-to-text';
const DEFAULT_STT_LANGUAGE = 'en';

type RuntimeEnv = Record<string, unknown>;

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

async function getCloudflareEnv() {
  try {
    const { getCloudflareContext } = await import('@opennextjs/cloudflare');
    const { env } = await getCloudflareContext({ async: true });
    return env as RuntimeEnv;
  } catch {
    return {} as RuntimeEnv;
  }
}

function readEnvValue(env: RuntimeEnv, name: string) {
  const value = env[name];
  if (typeof value === 'string' && value.trim()) return value.trim();
  return process.env[name]?.trim() || '';
}

function readUpstreamError(value: unknown) {
  if (!value || typeof value !== 'object') return '';
  const record = value as Record<string, unknown>;
  const error = record.error;
  if (typeof error === 'string' && error.trim()) return error.trim();
  if (error && typeof error === 'object') {
    const message = (error as Record<string, unknown>).message;
    if (typeof message === 'string') return message;
  }
  return typeof record.message === 'string' ? record.message : '';
}

function normalizeSttLanguage(value: FormDataEntryValue | null) {
  if (typeof value !== 'string') return DEFAULT_STT_LANGUAGE;
  const normalized = value.trim().split('-')[0]?.toLowerCase() || '';
  return normalized || DEFAULT_STT_LANGUAGE;
}

// Connect while recording without invoking any authenticated service.
export function HEAD() {
  return new Response(null, {
    status: 204,
    headers: { 'Cache-Control': 'no-store' },
  });
}

export async function POST(request: Request) {
  try {
    const version = request.headers.get('X-Aitalk-Turn');
    const combined = version === '1' || version === '2';
    if (combined && request.headers.get('sec-fetch-site') === 'cross-site')
      return jsonError('Forbidden.', 403);
    if (
      Number(request.headers.get('content-length')) >
      MAX_AUDIO_BYTES + 1024 * 1024
    )
      return jsonError('Audio file is too large.', 413);
    // Overlap small, bounded mobile uploads with account verification.
    // Never parse an unbounded body or contact the agent before authorization.
    const size = Number(request.headers.get('content-length'));
    const upload =
      size > 0 && size <= 2 * 1024 * 1024
        ? request.formData().catch(() => null)
        : null;
    const env = getCloudflareEnv();
    const supabase = await createAitalkServerClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();
    if (userError || !user) return jsonError('Unauthorized.', 401);

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session?.access_token) return jsonError('Unauthorized.', 401);

    const [input, runtimeEnv] = await Promise.all([
      upload ?? request.formData(),
      env,
    ]);
    if (!input) return jsonError('Invalid audio upload.');
    const file = input.get('file');
    if (!(file instanceof File)) return jsonError('Audio file is required.');
    if (file.size <= 0) return jsonError('Audio file is empty.');
    if (file.size > MAX_AUDIO_BYTES) {
      return jsonError('Audio file is too large.', 413);
    }

    let turn: z.infer<typeof voiceContext> | undefined;
    if (combined) {
      const value = input.get('turn');
      if (typeof value !== 'string' || value.length > 512000)
        return jsonError('Invalid voice turn.');
      try {
        turn = voiceContext.parse(JSON.parse(value));
      } catch {
        return jsonError('Invalid voice turn.');
      }
    }
    // Only opted-in combined turns can request playback. Speech always
    // comes from the authenticated tutor's dialogue, never form text.
    let voice: z.infer<typeof playbackVoice> | undefined;
    const rawVoice = input.get('playback');
    if (
      version === '2' &&
      typeof rawVoice === 'string' &&
      rawVoice.length < 512
    ) {
      try {
        voice = playbackVoice.parse(JSON.parse(rawVoice));
      } catch {
        // Ignore an unsupported preference and keep normal client playback.
      }
    }
    const failure =
      turn?.locale === 'zh'
        ? '导师暂时无法回复，请重试。'
        : 'The tutor is unavailable. Please try again.';
    const normalizedLanguage = normalizeSttLanguage(input.get('language'));
    const agentUrl =
      readEnvValue(runtimeEnv, 'AITALK_STT_AGENT_URL') ||
      readEnvValue(runtimeEnv, 'COURSE_TUTOR_AGENT_STT_URL') ||
      STT_AGENT_URL;
    const agentFormData = new FormData();
    agentFormData.set(
      'file',
      file,
      file.type.includes('wav') ? 'speech.wav' : file.name || 'speech.webm'
    );
    agentFormData.set('language', normalizedLanguage);

    const transcription = fetch(agentUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
      },
      body: agentFormData,
      signal: request.signal,
    });

    // A failed course lookup must not drop a successful transcription.
    const context = turn
      ? prepareTutorTurn(supabase, user, { ...turn, text: '' }).catch(() => ({
          error: failure,
        }))
      : null;
    const response = await transcription;
    const data = await response.json().catch(() => null);
    if (!response.ok) {
      const error = readUpstreamError(data) || 'Speech transcription failed.';
      console.error('aitalk_speech_to_text_agent_failed', {
        status: response.status,
      });
      return jsonError(error, response.status);
    }

    const text = typeof data?.text === 'string' ? data.text.trim() : '';
    if (context && text) {
      return voiceResponse(
        text,
        async (onLine) => {
          const prepared = await context;
          if (request.signal.aborted) return { error: failure };
          if ('error' in prepared) return prepared;
          return prepared.reply(
            text,
            true,
            version === '2' ? onLine : undefined
          );
        },
        failure,
        voice && inlinePlayback(voice, session.access_token, request.signal),
        turn?.messages
      );
    }
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'no-store',
      },
    });
  } catch (error: unknown) {
    const caughtError = error instanceof Error ? error : undefined;
    console.error('aitalk_speech_to_text_failed', {
      message: caughtError?.message,
      stack: caughtError?.stack,
      name: caughtError?.name,
    });
    return jsonError(
      caughtError?.message || 'Speech transcription failed.',
      500
    );
  }
}

function inlinePlayback(
  voice: z.infer<typeof playbackVoice>,
  token: string,
  requestSignal: AbortSignal
) {
  const { lang } = voice;
  const name = resolveAitalkVoiceName(lang, voice.name);
  const style = resolveAitalkSpeechStyle(name, voice.style);
  return async (line: string, signal: AbortSignal) => {
    const dialog = readSuggestedReplies(line).visibleText || line;
    const text = prepareAitalkSpeechText(dialog, lang);
    if (!text || text.length > 4000) throw new Error('Invalid tutor dialogue');
    return requestSpeech(
      { text, lang, name, style },
      token,
      typeof AbortSignal.any === 'function'
        ? AbortSignal.any([requestSignal, signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000)
    );
  };
}

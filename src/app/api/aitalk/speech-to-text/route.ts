import { NextResponse } from 'next/server';
import { voiceResponse } from '@/features/aitalk/lib/voice-turn';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { prepareTutorTurn } from '@/features/aitalk/tutor-turn';
import { z } from 'zod';

// Only accept context, never a client-supplied transcript, identity or grade.
const voiceContext = z.object({
  conversationMode: z.enum([
    'guided',
    'review',
    'topic_free',
    'completed_lesson_free',
  ]),
  lessonId: z.number().int().positive().optional(),
  planId: z.number().int().positive().optional(),
  locale: z.enum(['en', 'zh']),
  chatTopic: z.string().max(32000).optional(),
  teacherName: z.string().max(256).optional(),
  learnLanguage: z.string().max(100).optional(),
  nativeLanguage: z.string().max(100).optional(),
  topicKey: z.string().max(128).optional(),
  topicTitle: z.string().max(512).optional(),
  topicContext: z.string().max(4096).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(4000),
      })
    )
    .max(99),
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

export async function POST(request: Request) {
  try {
    const combined = request.headers.get('X-Aitalk-Turn') === '1';
    if (combined && request.headers.get('sec-fetch-site') === 'cross-site')
      return jsonError('Forbidden.', 403);
    if (
      Number(request.headers.get('content-length')) >
      MAX_AUDIO_BYTES + 1024 * 1024
    )
      return jsonError('Audio file is too large.', 413);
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

    const [input, runtimeEnv] = await Promise.all([request.formData(), env]);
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
        async () => {
          const prepared = await context;
          if (request.signal.aborted) return { error: failure };
          if ('error' in prepared) return prepared;
          return prepared.reply(text, true);
        },
        failure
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

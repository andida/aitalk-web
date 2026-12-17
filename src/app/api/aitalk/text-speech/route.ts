import { NextResponse } from 'next/server';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/features/aitalk/constants';
import {
  DEFAULT_AITALK_SPEECH_STYLE,
  normalizeAitalkSpeechLang,
  prepareAitalkSpeechText,
  resolveAitalkSpeechStyle,
  resolveAitalkVoiceName,
} from '@/features/aitalk/lib/tts';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';

function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const lang = normalizeAitalkSpeechLang(body?.lang);
    const rawText = typeof body?.text === 'string' ? body.text : '';
    const text = prepareAitalkSpeechText(rawText, lang);
    if (!text) return jsonError('Text is required.');
    if (text.length > 4000) return jsonError('Text is too long.', 413);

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

    const voiceName = resolveAitalkVoiceName(lang, body?.name);
    const speechStyle = resolveAitalkSpeechStyle(
      voiceName,
      body?.style || DEFAULT_AITALK_SPEECH_STYLE
    );

    const response = await fetch(
      `${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/text-speech`,
      {
        method: 'POST',
        signal: request.signal,
        headers: {
          Accept: 'audio/mpeg, application/octet-stream',
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${session.access_token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text,
          rate: body?.rate || 'default',
          name: voiceName,
          lang,
          style: speechStyle,
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      console.error('aitalk_text_speech_function_failed', {
        status: response.status,
        body: errorText.slice(0, 500),
      });
      return jsonError('Text-to-speech failed.', response.status);
    }

    if (!response.body || response.headers.get('Content-Length') === '0') {
      return jsonError('Generated audio is empty.', 502);
    }
    // Forward chunks as they arrive, without buffering a second copy in the Worker.
    return new Response(response.body, {
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Type': 'audio/mpeg',
      },
    });
  } catch (error: unknown) {
    const caughtError = error instanceof Error ? error : undefined;
    console.error('aitalk_text_speech_failed', {
      message: caughtError?.message,
    });
    return jsonError(caughtError?.message || 'Text-to-speech failed.', 500);
  }
}

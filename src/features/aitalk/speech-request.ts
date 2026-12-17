import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/features/aitalk/constants';

// The caller verifies the user and normalizes the voice and spoken text.
export function requestSpeech(
  {
    text,
    lang,
    name: voiceName,
    style: speechStyle,
    rate = 'default',
  }: {
    text: string;
    lang: string;
    name: string;
    style: string;
    rate?: string;
  },
  accessToken: string,
  signal: AbortSignal
) {
  return fetch(`${SUPABASE_URL.replace(/\/$/, '')}/functions/v1/text-speech`, {
    method: 'POST',
    signal,
    headers: {
      Accept: 'audio/mpeg, application/octet-stream',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      text,
      rate,
      name: voiceName,
      lang,
      style: speechStyle,
    }),
  });
}

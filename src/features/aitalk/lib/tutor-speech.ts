import { buildAitalkSpeechSsml } from './tts';

// Keep the same speech sample rate but use half the bandwidth on standby.
export const standbySpeechFormat = 'audio-16khz-64kbitrate-mono-mp3';
export const standardSpeechFormat = 'audio-16khz-128kbitrate-mono-mp3';
export type SpeechFormat =
  | typeof standbySpeechFormat
  | typeof standardSpeechFormat;

type Speech = Parameters<typeof buildAitalkSpeechSsml>[0];

// Called only with normalized tutor dialogue after an authenticated turn.
// Never wait for a complete MP3 before forwarding its first frames.
export async function streamTutorSpeech(
  speech: Speech,
  signal: AbortSignal,
  fallback: () => Promise<Response>,
  key = process.env.AZURE_SPEECH_KEY?.trim(),
  region = process.env.AZURE_SPEECH_REGION?.trim() || 'southeastasia',
  format: SpeechFormat = standardSpeechFormat
) {
  signal.throwIfAborted();
  if (!key || !/^[a-z0-9]+$/.test(region)) return fallback();
  try {
    const response = await fetch(
      'https://' + region + '.tts.speech.microsoft.com/cognitiveservices/v1',
      {
        method: 'POST',
        signal,
        // Workers rejects 'error' before I/O. Never follow a redirect with the key.
        redirect: 'manual',
        headers: {
          'Content-Type': 'application/ssml+xml',
          'Ocp-Apim-Subscription-Key': key,
          'X-Microsoft-OutputFormat': format,
          'User-Agent': 'AITalk',
          Accept: 'audio/mpeg',
          'Accept-Encoding': 'identity',
          'Cache-Control': 'no-transform',
        },
        body: buildAitalkSpeechSsml(speech),
      }
    );
    if (
      response.ok &&
      response.body &&
      response.headers.get('content-length') !== '0'
    )
      return response;
    // Do not retry rate or quota limits on another route.
    if (response.status === 429 || response.status === 402) return response;
    await response.body?.cancel();
  } catch {
    signal.throwIfAborted();
  }
  signal.throwIfAborted();
  return fallback();
}

import { readSuggestedReplies } from '@/features/aitalk/lib/suggested-replies';
import {
  prepareAitalkSpeechText,
  resolveAitalkSpeechStyle,
  resolveAitalkVoiceName,
} from '@/features/aitalk/lib/tts';
import { z } from 'zod';

import {
  standbySpeechFormat,
  streamTutorSpeech,
  type SpeechFormat,
} from './lib/tutor-speech';
import { prepareSpeechConnection } from './lib/tutor-synthesis';
import { requestSpeech } from './speech-request';

export const playbackVoice = z.object({
  lang: z.string().trim().min(1).max(40),
  name: z.string().max(150),
  style: z.string().max(64),
});

export function inlinePlayback(
  voice: z.infer<typeof playbackVoice>,
  token: string,
  requestSignal: AbortSignal,
  env?: { AZURE_SPEECH_KEY?: string; AZURE_SPEECH_REGION?: string },
  format?: SpeechFormat
) {
  const { lang } = voice;
  const name = resolveAitalkVoiceName(lang, voice.name);
  const style = resolveAitalkSpeechStyle(name, voice.style);
  // Stream plain text only for the known English standby voice. The rest
  // retain their original SSML, including any language-specific settings.
  const streamVoice =
    format === standbySpeechFormat &&
    name === 'en-US-Jenny:DragonHDLatestNeural' &&
    lang === 'en-US'
      ? { name, lang, style }
      : undefined;
  const connect = () =>
    env
      ? prepareSpeechConnection(env, requestSignal, format, streamVoice)
      : undefined;
  let connected = connect();
  const speak = async (line: string, signal: AbortSignal) => {
    const dialog = readSuggestedReplies(line).visibleText || line;
    const text = prepareAitalkSpeechText(dialog, lang);
    if (!text || text.length > 4000) throw new Error('Invalid tutor dialogue');
    const speech = { text, lang, name, style };
    const combined =
      typeof AbortSignal.any === 'function'
        ? AbortSignal.any([requestSignal, signal, AbortSignal.timeout(15000)])
        : AbortSignal.timeout(15000);
    return (
      connected?.(speech, combined) ??
      streamTutorSpeech(
        speech,
        combined,
        () => requestSpeech(speech, token, combined),
        env?.AZURE_SPEECH_KEY?.trim(),
        env?.AZURE_SPEECH_REGION?.trim(),
        format
      )
    );
  };
  let primed = false;
  return Object.assign(speak, {
    prime() {
      if (primed || requestSignal.aborted) return;
      primed = true;
      if (connected?.expired()) connected = connect();
      connected?.prime();
    },
  });
}

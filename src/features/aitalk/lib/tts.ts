export const DEFAULT_AITALK_VOICE_NAME = 'en-US-Jenny:DragonHDLatestNeural';
export const DEFAULT_AITALK_SPEECH_LANG = 'en-US';
export const DEFAULT_AITALK_SPEECH_STYLE = 'friendly';

const VOICE_BY_LANG: Record<string, string> = {
  'en-us': 'en-US-Jenny:DragonHDLatestNeural',
  en: 'en-US-Jenny:DragonHDLatestNeural',
  'zh-cn': 'zh-CN-Xiaoxiao:DragonHDFlashLatestNeural',
  zh: 'zh-CN-Xiaoxiao:DragonHDFlashLatestNeural',
  'zh-hk': 'zh-HK-HiuMaan:DragonHDOmniLatestNeural',
  'zh-tw': 'zh-TW-HsiaoChen:DragonHDOmniLatestNeural',
  'ja-jp': 'ja-JP-Nanami:DragonHDOmniLatestNeural',
  ja: 'ja-JP-Nanami:DragonHDOmniLatestNeural',
  'ko-kr': 'ko-KR-SunHi:DragonHDOmniLatestNeural',
  ko: 'ko-KR-SunHi:DragonHDOmniLatestNeural',
  'fr-fr': 'fr-FR-Denise:DragonHDOmniLatestNeural',
  fr: 'fr-FR-Denise:DragonHDOmniLatestNeural',
  'de-de': 'de-DE-Katja:DragonHDOmniLatestNeural',
  de: 'de-DE-Katja:DragonHDOmniLatestNeural',
  'it-it': 'it-IT-Elsa:DragonHDOmniLatestNeural',
  it: 'it-IT-Elsa:DragonHDOmniLatestNeural',
  'es-es': 'es-ES-Elvira:DragonHDOmniLatestNeural',
  es: 'es-ES-Elvira:DragonHDOmniLatestNeural',
  'pt-br': 'pt-BR-Francisca:DragonHDOmniLatestNeural',
  pt: 'pt-BR-Francisca:DragonHDOmniLatestNeural',
  'vi-vn': 'vi-VN-HoaiMy:DragonHDOmniLatestNeural',
  vi: 'vi-VN-HoaiMy:DragonHDOmniLatestNeural',
};

const LEGACY_VOICE_UPGRADES: Record<string, string> = {
  'en-us-jennyneural': 'en-US-Jenny:DragonHDLatestNeural',
  'en-us-emmamultilingualneural': 'en-US-Emma:DragonHDLatestNeural',
  'zh-cn-xiaoxiaoneural': 'zh-CN-Xiaoxiao:DragonHDFlashLatestNeural',
  'zh-hk-hiumaanneural': 'zh-HK-HiuMaan:DragonHDOmniLatestNeural',
  'zh-tw-hsiaochenneural': 'zh-TW-HsiaoChen:DragonHDOmniLatestNeural',
  'ja-jp-nanamineural': 'ja-JP-Nanami:DragonHDOmniLatestNeural',
  'ko-kr-sunhineural': 'ko-KR-SunHi:DragonHDOmniLatestNeural',
  'fr-fr-deniseneural': 'fr-FR-Denise:DragonHDOmniLatestNeural',
  'de-de-katjaneural': 'de-DE-Katja:DragonHDOmniLatestNeural',
  'it-it-elsaneural': 'it-IT-Elsa:DragonHDOmniLatestNeural',
  'es-es-elviraneural': 'es-ES-Elvira:DragonHDOmniLatestNeural',
  'pt-br-franciscaneural': 'pt-BR-Francisca:DragonHDOmniLatestNeural',
  'vi-vn-hoaimyneural': 'vi-VN-HoaiMy:DragonHDOmniLatestNeural',
};

const XIAOXIAO_FLASH_STYLES = new Set([
  'angry',
  'chat',
  'cheerful',
  'customer-service',
  'excited',
  'fearful',
  'sad',
  'voice-assistant',
]);

const DRAGON_HD_STYLES = new Set([
  'amazed',
  'amused',
  'angry',
  'annoyed',
  'anxious',
  'appreciative',
  'calm',
  'cautious',
  'concerned',
  'confident',
  'confused',
  'curious',
  'defeated',
  'defensive',
  'defiant',
  'determined',
  'disappointed',
  'disgusted',
  'doubtful',
  'encouraging',
  'excited',
  'fast',
  'fearful',
  'frustrated',
  'happy',
  'hesitant',
  'hurt',
  'impatient',
  'impressed',
  'intrigued',
  'laughing',
  'optimistic',
  'panicked',
  'pleading',
  'quiet',
  'reassuring',
  'reflective',
  'remorseful',
  'resigned',
  'sad',
  'sarcastic',
  'secretive',
  'serious',
  'shouting',
  'shy',
  'skeptical',
  'slow',
  'surprised',
  'suspicious',
  'sympathetic',
  'upset',
  'urgent',
  'whispering',
]);

const DRAGON_HD_OMNI_STYLES = new Set([
  ...[...DRAGON_HD_STYLES].filter((style) => style !== 'whispering'),
  'ecstatic',
  'joking',
  'painful',
  'panting',
  'proud',
  'relieved',
  'shocked',
  'struggling',
  'terrified',
]);

export function normalizeAitalkSpeechLang(value: unknown) {
  const lang = typeof value === 'string' ? value.trim() : '';
  return lang || DEFAULT_AITALK_SPEECH_LANG;
}

export function resolveAitalkVoiceName(lang: string, value?: unknown) {
  const requested = typeof value === 'string' ? value.trim() : '';
  const normalized = normalizeAitalkSpeechLang(lang).toLowerCase();
  const voice =
    requested ||
    VOICE_BY_LANG[normalized] ||
    VOICE_BY_LANG[normalized.split('-')[0]] ||
    DEFAULT_AITALK_VOICE_NAME;
  return LEGACY_VOICE_UPGRADES[voice.toLowerCase()] || voice;
}

export function resolveAitalkSpeechStyle(voiceName: string, style?: unknown) {
  const requested =
    (typeof style === 'string' ? style.trim() : '') ||
    DEFAULT_AITALK_SPEECH_STYLE;
  const normalized = requested.toLowerCase();
  const voice = voiceName.toLowerCase();

  if (voice.includes('dragonhdflash')) {
    if (XIAOXIAO_FLASH_STYLES.has(normalized)) return normalized;
    if (normalized === 'customerservice') return 'customer-service';
    return 'chat';
  }

  if (voice.includes('dragonhdomni')) {
    if (DRAGON_HD_OMNI_STYLES.has(normalized)) return normalized;
    return 'encouraging';
  }

  if (voice.includes('dragonhd')) {
    if (DRAGON_HD_STYLES.has(normalized)) return normalized;
    return 'encouraging';
  }

  return requested;
}

export function prepareAitalkSpeechText(text: string, lang: string) {
  let clean = text.trim();
  if (!clean) return '';

  clean = clean.replaceAll(/```[\s\S]*?```/g, ' ');
  clean = clean.replaceAll(/`([^`]*)`/g, '$1');
  clean = clean.replaceAll(/\*\*|\*/g, ' ');
  clean = clean.replaceAll(
    /^\s*(提示|你可以这样说|Hint|You can say)\s*[:：]/gim,
    ''
  );
  clean = clean.replaceAll(/_{2,}|＿+/g, ' ');
  clean = clean.replaceAll(/[_＿]/g, ' ');

  if (!isCjkTargetLanguage(lang)) {
    clean = clean.replaceAll(
      /[\(（][^\)）]*[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af][^\)）]*[\)）]/g,
      ' '
    );
    clean = clean.replaceAll(
      /[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af]+/g,
      ' '
    );
    clean = clean.replaceAll(/[\u3000-\u303f\uff00-\uffef]+/g, ' ');
  }

  clean = clean.replaceAll(/\s+([,.!?;:])/g, '$1');
  clean = clean.replaceAll(/\s+/g, ' ').trim();
  return clean;
}

export function toPlayableSpeechBlob(blob: Blob) {
  if (blob.type.toLowerCase().startsWith('audio/')) return blob;
  return new Blob([blob], { type: 'audio/mpeg' });
}

export function escapeAitalkSpeechXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export function buildAitalkSpeechSsml({
  lang,
  name,
  rate = 'default',
  style,
  text,
}: {
  lang: string;
  name: string;
  rate?: string;
  style: string;
  text: string;
}) {
  const resolvedName = resolveAitalkVoiceName(lang, name);
  const speechLang = escapeAitalkSpeechXml(normalizeAitalkSpeechLang(lang));
  const speechName = escapeAitalkSpeechXml(resolvedName);
  const speechRate = escapeAitalkSpeechXml(rate || 'default');
  const speechStyle = escapeAitalkSpeechXml(
    resolveAitalkSpeechStyle(resolvedName, style)
  );
  const speechText = escapeAitalkSpeechXml(text);
  const styleDegree = resolvedName.toLowerCase().includes('dragonhd')
    ? ''
    : ' styledegree="1.5"';

  return `<speak version="1.0" xmlns:mstts="https://www.w3.org/2001/mstts" xmlns="https://www.w3.org/2001/10/synthesis" xml:lang="${speechLang}">
  <voice name="${speechName}">
    <prosody rate="${speechRate}">
      <mstts:express-as style="${speechStyle}"${styleDegree}>
        ${speechText}
      </mstts:express-as>
    </prosody>
  </voice>
</speak>`;
}

function isCjkTargetLanguage(lang: string) {
  const normalized = lang.toLowerCase();
  return (
    normalized.startsWith('zh') ||
    normalized.startsWith('ja') ||
    normalized.startsWith('ko')
  );
}

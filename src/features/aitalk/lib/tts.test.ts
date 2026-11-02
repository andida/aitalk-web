import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildAitalkSpeechSsml,
  prepareAitalkSpeechText,
  resolveAitalkSpeechStyle,
  resolveAitalkVoiceName,
  toPlayableSpeechBlob,
} from './tts';

test('language defaults use the HD voice for that locale', () => {
  assert.equal(
    resolveAitalkVoiceName('en-US'),
    'en-US-Jenny:DragonHDLatestNeural'
  );
  assert.equal(
    resolveAitalkVoiceName('zh-CN'),
    'zh-CN-Xiaoxiao:DragonHDFlashLatestNeural'
  );
  assert.equal(
    resolveAitalkVoiceName('ja'),
    'ja-JP-Nanami:DragonHDOmniLatestNeural'
  );
});

test('stored standard voice names upgrade to the matching HD voice', () => {
  assert.equal(
    resolveAitalkVoiceName('en-US', 'en-US-JennyNeural'),
    'en-US-Jenny:DragonHDLatestNeural'
  );
  assert.equal(
    resolveAitalkVoiceName('zh-CN', 'zh-CN-XiaoxiaoNeural'),
    'zh-CN-Xiaoxiao:DragonHDFlashLatestNeural'
  );
  assert.equal(
    resolveAitalkVoiceName('en-US', 'en-US-EmmaMultilingualNeural'),
    'en-US-Emma:DragonHDLatestNeural'
  );
  assert.equal(
    resolveAitalkSpeechStyle('en-US-Emma:DragonHDLatestNeural', 'friendly'),
    'encouraging'
  );
  assert.equal(
    resolveAitalkVoiceName('en-US', 'en-US-AriaNeural'),
    'en-US-AriaNeural'
  );
});

test('friendly and chat map to a style the selected HD voice accepts', () => {
  assert.equal(
    resolveAitalkSpeechStyle('en-US-Jenny:DragonHDLatestNeural', 'friendly'),
    'encouraging'
  );
  assert.equal(
    resolveAitalkSpeechStyle('en-US-Jenny:DragonHDLatestNeural', 'chat'),
    'encouraging'
  );
  assert.equal(
    resolveAitalkSpeechStyle(
      'zh-CN-Xiaoxiao:DragonHDFlashLatestNeural',
      'friendly'
    ),
    'chat'
  );
  assert.equal(
    resolveAitalkSpeechStyle(
      'zh-CN-Xiaoxiao:DragonHDFlashLatestNeural',
      'cheerful'
    ),
    'cheerful'
  );
  assert.equal(
    resolveAitalkSpeechStyle('ja-JP-Nanami:DragonHDOmniLatestNeural', 'chat'),
    'encouraging'
  );
  assert.equal(
    resolveAitalkSpeechStyle('en-US-AriaNeural', 'friendly'),
    'friendly'
  );
});

test('English speech drops Chinese hint punctuation left after translation', () => {
  const text = prepareAitalkSpeechText(
    'Hi, I’m Sonia. Hint: 今天目标：说名字、城市和一个简单身份。 I am Alex.',
    'en-US'
  );

  assert.equal(text.includes('：'), false);
  assert.equal(text.includes('、'), false);
  assert.equal(text.includes('。'), false);
  assert.match(text, /I’m Sonia/);
  assert.match(text, /I am Alex/);
});

test('speech audio without a browser audio type is played as mpeg', () => {
  const original = new Blob([Uint8Array.from([1, 2, 3])], {
    type: 'application/octet-stream',
  });
  const playable = toPlayableSpeechBlob(original);

  assert.equal(playable.type, 'audio/mpeg');
  assert.equal(
    toPlayableSpeechBlob(new Blob([], { type: 'audio/mp4' })).type,
    'audio/mp4'
  );
});

test('HD ssml keeps the upgraded voice and drops the classic style degree', () => {
  const ssml = buildAitalkSpeechSsml({
    lang: 'en-US',
    name: 'en-US-JennyNeural',
    style: 'friendly',
    text: 'Hello',
  });

  assert.match(ssml, /voice name="en-US-Jenny:DragonHDLatestNeural"/);
  assert.match(ssml, /style="encouraging"/);
  assert.doesNotMatch(ssml, /styledegree/);
});

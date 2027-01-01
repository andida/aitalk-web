'use client';

import { useEffect, useState } from 'react';
import {
  accessKey,
  practiceMode,
  readMode,
  resumePath,
  type Mode,
} from '@/features/aitalk/lib/learner-access';

import examples from './examples.json';

export default function PracticeAccess() {
  const [ready, setReady] = useState(false);
  const [zh, setZh] = useState(false);
  const [mode, setMode] = useState<Mode | null>(null);
  const [age, setAge] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [index, setIndex] = useState(0);
  const [error, setError] = useState('');
  const prefix = zh ? '/zh' : '';
  const t = (en: string, cn: string) => (zh ? cn : en);
  const button =
    'min-h-12 rounded-2xl bg-emerald-800 px-5 font-semibold text-white disabled:opacity-40';

  function resume() {
    const next = new URLSearchParams(location.search).get('next');
    location.replace(resumePath(next));
  }
  useEffect(() => {
    const chinese = new URLSearchParams(location.search).get('lang') === 'zh';
    setZh(chinese);
    document.documentElement.lang = chinese ? 'zh-CN' : 'en';
    const saved = readMode(document.cookie);
    if (saved === 'adult') {
      resume();
      return;
    }
    setMode(saved);
    setReady(true);
    window.speechSynthesis?.getVoices();
    return () => window.speechSynthesis?.cancel();
  }, []);
  function select() {
    const selection = readMode(document.cookie) ?? practiceMode(age);
    if (!selection) return;
    setAge('');
    if (!readMode(document.cookie)) {
      document.cookie =
        accessKey +
        '=' +
        selection +
        '; Path=/; SameSite=Lax' +
        (location.protocol === 'https:' ? '; Secure' : '') +
        (selection === 'adult' ? '' : '; Max-Age=2592000');
    }
    const saved = readMode(document.cookie);
    if (!saved) {
      setError(
        t(
          'Allow essential cookies to continue.',
          '请允许必要的 Cookie 后继续。'
        )
      );
      return;
    }
    if (saved === 'adult') resume();
    else setMode(saved);
  }
  function listen(rate: number) {
    const voice = window.speechSynthesis
      ?.getVoices()
      .find((v) => v.localService && /^en[-_]/i.test(v.lang));
    if (!voice) {
      setError(
        t(
          'Install a local English voice or read aloud on your own.',
          '请安装本机英语语音，或直接看句子跟读。'
        )
      );
      return;
    }
    setError('');
    speechSynthesis.cancel();
    const line = new SpeechSynthesisUtterance(examples[index][0]);
    line.voice = voice;
    line.lang = voice.lang;
    line.rate = rate;
    speechSynthesis.speak(line);
  }
  if (!ready) return null;
  return (
    <main className="grid min-h-dvh place-items-center bg-emerald-50 px-4 py-10 text-slate-900">
      <section className="w-full max-w-md space-y-5 rounded-3xl bg-white p-6 shadow-sm sm:p-9">
        <p className="font-bold text-emerald-800">AITalk</p>
        {!mode ? (
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              select();
            }}
          >
            <h1 className="text-2xl font-bold">
              <label htmlFor="years">
                {t('How old are you?', '你今年几岁？')}
              </label>
            </h1>
            <p>
              {t(
                'Your browser selects a practice mode. Your exact age is not saved or sent.',
                '浏览器会选择适合你的练习模式，不会保存或上传具体年龄。'
              )}
            </p>
            <input
              id="years"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              maxLength={3}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg"
              value={age}
              placeholder={t('Age in years', '周岁')}
              onChange={(e) => setAge(e.target.value)}
            />
            <button
              className={button + ' w-full'}
              disabled={!practiceMode(age)}
            >
              {t('Continue', '继续')}
            </button>
            <p className="text-sm">
              {t(
                'We updated our terms and privacy policy for guided practice.',
                '用户协议和隐私政策已新增引导跟读说明。'
              )}
            </p>
          </form>
        ) : mode === 'limited' ? (
          <h1 className="text-xl font-semibold">
            {t(
              'AITalk is for ages 13 and up. No account was created.',
              'AITalk 仅限年满 13 周岁的人使用。未创建账号。'
            )}
          </h1>
        ) : !agreed ? (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold">
              {t('Listen and repeat', '听一听，跟着说')}
            </h1>
            <p>
              {t(
                'Practice on this device without an account, recording, AI chat or purchases. Use fictional names. Ask your parent or guardian to read both policies with you.',
                '在本机跟读，无需登录，不录音，不开放 AI 对话和购买。请使用虚构姓名，并与监护人一起阅读下方协议和隐私政策。'
              )}
            </p>
            <button
              className={button + ' py-3'}
              onClick={() => setAgreed(true)}
            >
              {t(
                'As parent or guardian, I have read both policies and agree to this practice',
                '我是监护人，已阅读用户协议和隐私政策，同意孩子在本机跟读'
              )}
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <p>
              {index + 1} / {examples.length}
            </p>
            <h1 aria-live="polite" className="text-2xl font-bold">
              {examples[index][0]}
            </h1>
            {zh && <p>{examples[index][1]}</p>}
            <div className="flex flex-wrap gap-3">
              {[1, 0.75].map((rate) => (
                <button
                  className={button}
                  key={rate}
                  onClick={() => listen(rate)}
                >
                  {t('Listen', '跟读')} {rate}×
                </button>
              ))}
            </div>
            <div className="flex justify-between text-emerald-800">
              <button
                className="min-h-12"
                disabled={!index}
                onClick={() => {
                  window.speechSynthesis?.cancel();
                  setIndex((i) => i - 1);
                }}
              >
                {t('Previous', '上一句')}
              </button>
              <button
                className="min-h-12"
                onClick={() => {
                  window.speechSynthesis?.cancel();
                  setIndex((i) => (i + 1) % examples.length);
                }}
              >
                {index === examples.length - 1
                  ? t('Start over', '再练一次')
                  : t('Next', '下一句')}
              </button>
            </div>
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="flex gap-5 text-sm font-medium text-emerald-800">
          <a href={prefix + '/terms-of-service'}>
            {t('Terms of Service', '用户协议')}
          </a>
          <a href={prefix + '/privacy-policy'}>
            {t('Privacy Policy', '隐私政策')}
          </a>
        </div>
        {mode && (
          <p className="text-sm text-slate-600">
            {t(
              'This browser remembers this mode for 30 days. For help, contact support@aitalk.im.',
              '此浏览器会保留此模式 30 天。如需帮助，请联系 support@aitalk.im。'
            )}
          </p>
        )}
      </section>
    </main>
  );
}

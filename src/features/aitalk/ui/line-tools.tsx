'use client';

import { useState, type ReactNode } from 'react';
import { Bookmark, Languages, Loader2 } from 'lucide-react';
import { useLocale } from 'next-intl';

import { bookmarkAction, studyAction } from '../study-actions';
import { QuotaNotice } from './quota-notice';

export function LineTools({
  text,
  children,
}: {
  text: string;
  children?: ReactNode;
}) {
  const zh = useLocale() === 'zh';
  const [translation, setTranslation] = useState('');
  const [visible, setVisible] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState<'save' | 'translate' | null>(null);
  const [error, setError] = useState<React.ReactNode>(null);
  async function run(action: 'save' | 'translate') {
    setError('');
    if (action === 'translate' && translation) {
      setVisible(!visible);
      return;
    }
    setBusy(action);
    try {
      if (action === 'save') {
        const result = await bookmarkAction({ sentence: text });
        if (!result.ok) throw new Error();
        setSaved(true);
      } else {
        const result = await studyAction({
          tool: 'translate',
          text,
          toLearning: false,
        });
        if ('error' in result)
          setError(
            result.code === 'quota' ? (
              <QuotaNotice zh={zh} onResolved={() => setError(null)} />
            ) : (
              result.error
            )
          );
        if ('translation' in result) {
          setTranslation(result.translation);
          setVisible(true);
        }
      }
    } catch {
      setError(
        zh ? '操作失败，请重试。' : 'Could not complete this action. Try again.'
      );
    } finally {
      setBusy(null);
    }
  }
  const style =
    'inline-flex min-h-11 min-w-11 justify-center items-center gap-1 rounded-lg px-1 min-[390px]:px-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-70 dark:text-emerald-300 dark:hover:bg-white/10';
  return (
    <>
      <div className="flex flex-wrap items-center gap-x-1">
        {children}
        <button
          type="button"
          className={style}
          disabled={!!busy}
          aria-expanded={visible}
          onClick={() => run('translate')}
        >
          {busy === 'translate' ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Languages className="size-4" />
          )}
          {visible ? (zh ? '隐藏译文' : 'Hide') : zh ? '翻译' : 'Translate'}
        </button>
        <button
          type="button"
          className={style}
          disabled={saved || !!busy}
          onClick={() => run('save')}
        >
          {busy === 'save' ? (
            <Loader2 className="size-4 animate-spin" />
          ) : (
            <Bookmark
              className="size-4"
              fill={saved ? 'currentColor' : 'none'}
            />
          )}
          {saved ? (zh ? '已收藏' : 'Saved') : zh ? '收藏' : 'Save'}
        </button>
      </div>
      {visible && (
        <p
          dir="auto"
          className="my-2 basis-full border-l-2 border-emerald-500 pl-3 text-sm whitespace-pre-wrap text-zinc-600 dark:text-zinc-300"
        >
          {translation}
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-300">
          {error}
        </p>
      )}
    </>
  );
}

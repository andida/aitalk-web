'use client';

import { useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  BookmarkCheck,
  Loader2,
  Search,
  Square,
  Volume2,
} from 'lucide-react';
import { useLocale } from 'next-intl';

import { Button } from '@/shared/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/shared/components/ui/dialog';
import { Input } from '@/shared/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/shared/components/ui/tabs';
import { Textarea } from '@/shared/components/ui/textarea';

import type { LookupWord, SavedItem } from '../lib/study-tools';
import { bookmarkAction, studyAction } from '../study-actions';
import { QuotaNotice } from './quota-notice';
import { useSpeaker } from './use-speaker';

export function StudyLibrary({
  items,
  learn,
  native,
  codes,
}: {
  items: SavedItem[] | null;
  learn: string;
  native: string;
  codes: Record<string, string>;
}) {
  const zh = useLocale() === 'zh';
  const speaker = useSpeaker();
  const [tool, setTool] = useState('dictionary');
  const [query, setQuery] = useState('');
  const [toLearning, setToLearning] = useState(true);
  const [word, setWord] = useState<LookupWord | null>(null);
  const [translation, setTranslation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<React.ReactNode>(null);
  const [saving, setSaving] = useState('');
  const [saveError, setSaveError] = useState('');
  const [language, setLanguage] = useState(learn);
  const [kind, setKind] = useState('0');
  const [filter, setFilter] = useState('');
  const dictionary = tool === 'dictionary';
  const source = toLearning ? native : learn;
  const target = toLearning ? learn : native;
  const languages = [
    ...new Set([learn, language, ...(items ?? []).map((row) => row.language)]),
  ];
  const saved = (items ?? []).filter((row) => row.language === language);
  const filtered = saved.filter(
    (row) =>
      row.type === kind &&
      [row.word.word, row.word.target_meaning].some((text) =>
        text?.toLowerCase().includes(filter.trim().toLowerCase())
      )
  );
  const panel =
    'min-w-0 rounded-3xl border border-emerald-950/10 bg-white p-4 shadow-sm sm:p-5 dark:border-white/10 dark:bg-white/5';

  function resetResult() {
    speaker.stop();
    setWord(null);
    setTranslation('');
    setError('');
  }
  async function search() {
    if (busy || !query.trim()) return;
    resetResult();
    setBusy(true);
    try {
      const result = await studyAction(
        dictionary
          ? { tool: 'dictionary', text: query }
          : { tool: 'translate', text: query, toLearning }
      );
      if ('error' in result)
        setError(
          result.code === 'quota' ? (
            <QuotaNotice zh={zh} onResolved={() => setError(null)} />
          ) : (
            result.error
          )
        );
      if ('word' in result) setWord(result.word);
      if ('translation' in result) setTranslation(result.translation);
    } catch {
      setError(zh ? '请求失败，请重试。' : 'Request failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  async function toggle(
    key: string,
    input: Parameters<typeof bookmarkAction>[0]
  ) {
    setSaving(key);
    setSaveError('');
    try {
      if (!(await bookmarkAction(input)).ok) throw new Error();
    } catch {
      setSaveError(key);
    } finally {
      setSaving('');
    }
  }

  function play(text: string, lang: string) {
    const playing = speaker.playing === text;
    return (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="size-11 rounded-full text-emerald-700 dark:text-emerald-300"
        aria-label={
          (playing ? (zh ? '停止' : 'Stop') : zh ? '朗读' : 'Play') + ' ' + text
        }
        onClick={() => speaker.speak(text, codes[lang])}
      >
        {playing ? <Square className="fill-current" /> : <Volume2 />}
      </Button>
    );
  }

  function entry(
    text: string,
    lang: string,
    type: string,
    details?: LookupWord,
    row?: SavedItem
  ) {
    const savedRow =
      row ??
      items?.find(
        (item) =>
          item.type === type &&
          item.language === lang &&
          item.word.word === text
      );
    const id = row ? 'list' + row.id : 'result' + text;
    const definition =
      details?.target_language && details.target_language !== native
        ? undefined
        : details;
    return (
      <div key={id} className="min-w-0 py-2 wrap-anywhere">
        <div className="flex items-start gap-1">
          <div className="mr-auto min-w-0 self-center">
            <p
              dir="auto"
              className="text-base leading-6 font-bold whitespace-pre-wrap"
            >
              {text}
            </p>
            {definition?.phonetic && (
              <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
                {definition.phonetic}
              </p>
            )}
          </div>
          {play(text, lang)}
          {(savedRow || (lang === learn && details?.id !== null)) && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 rounded-full text-emerald-700 dark:text-emerald-300"
              disabled={!!saving || !items}
              aria-label={
                (savedRow
                  ? zh
                    ? '取消收藏'
                    : 'Unsave'
                  : zh
                    ? '收藏'
                    : 'Save') +
                ' ' +
                text
              }
              aria-pressed={!!savedRow}
              onClick={() =>
                toggle(
                  id,
                  savedRow
                    ? { removeId: savedRow.id }
                    : details?.id
                      ? { wordId: details.id }
                      : { sentence: text }
                )
              }
            >
              {saving === id ? (
                <Loader2 className="animate-spin" />
              ) : savedRow ? (
                <BookmarkCheck />
              ) : (
                <Bookmark />
              )}
            </Button>
          )}
        </div>
        {details?.id === null && !savedRow && (
          <p role="status" className="text-sm text-zinc-500">
            {zh ? '当前无法收藏此词。' : 'This word is unavailable to save.'}
          </p>
        )}
        {definition?.target_meaning && (
          <p dir="auto" className="mt-1 text-sm leading-6">
            {definition.target_meaning}
          </p>
        )}
        {definition?.sentence && (
          <div className="mt-2 border-l-2 border-emerald-500 pl-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
            <p dir="auto">{definition.sentence}</p>
            {definition.target_sentence && (
              <details>
                <summary className="cursor-pointer font-bold text-emerald-700 dark:text-emerald-300">
                  {zh ? '例句翻译' : 'Example translation'}
                </summary>
                <p dir="auto">{definition.target_sentence}</p>
              </details>
            )}
          </div>
        )}
        {saveError === id && (
          <p role="alert" className="text-sm text-red-600">
            {zh
              ? '收藏更新失败，请重试。'
              : 'Could not update your collection. Try again.'}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="grid min-w-0 content-start gap-4">
      <section className={panel}>
        <Tabs
          value={tool}
          onValueChange={(value) => {
            setTool(value);
            setQuery('');
            resetResult();
          }}
        >
          <TabsList className="grid h-12 w-full grid-cols-2 rounded-xl">
            <TabsTrigger disabled={busy} className="h-full" value="dictionary">
              {zh ? '词典' : 'Dictionary'}
            </TabsTrigger>
            <TabsTrigger disabled={busy} className="h-full" value="translate">
              {zh ? '翻译' : 'Translate'}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <form
          className="mt-4"
          onSubmit={(event) => {
            event.preventDefault();
            void search();
          }}
        >
          {dictionary ? (
            <div className="flex gap-2">
              <Input
                aria-label={zh ? '查词' : 'Look up a word'}
                maxLength={100}
                autoCapitalize="none"
                className="h-11 min-w-0 rounded-xl"
                value={query}
                disabled={busy}
                placeholder={zh ? '输入单词' : 'Look up a word in ' + learn}
                onChange={(event) => {
                  setQuery(event.target.value);
                  resetResult();
                }}
              />
              <Button
                className="size-11 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
                disabled={busy || !query.trim()}
                aria-label={zh ? '查找' : 'Search'}
              >
                {busy ? <Loader2 className="animate-spin" /> : <Search />}
              </Button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-evenly gap-2 text-sm font-bold">
                {source}
                <Button
                  type="button"
                  size="icon"
                  variant="outline"
                  className="size-11 rounded-full"
                  disabled={busy}
                  aria-label={zh ? '交换语言' : 'Swap languages'}
                  onClick={() => {
                    setToLearning(!toLearning);
                    setQuery(translation || query);
                    resetResult();
                  }}
                >
                  <ArrowLeftRight />
                </Button>
                {target}
              </div>
              <Textarea
                className="my-3 min-h-24 rounded-xl"
                maxLength={4000}
                value={query}
                disabled={busy}
                aria-label={zh ? '待翻译文本' : 'Text to translate'}
                placeholder={
                  zh ? '输入要翻译的内容' : 'Enter text in ' + source
                }
                onChange={(event) => {
                  setQuery(event.target.value);
                  resetResult();
                }}
              />
              <Button
                disabled={busy || !query.trim()}
                className="h-11 w-full rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
              >
                {busy && <Loader2 className="animate-spin" />}
                {zh ? '翻译' : 'Translate'}
              </Button>
            </>
          )}
        </form>
        <div aria-live="polite">
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-600">
              {error}
            </p>
          )}
          {word && entry(word.word, learn, '0', word)}
          {translation && entry(translation, target, '1')}
        </div>
      </section>
      {speaker.failed && (
        <p role="alert" className="text-sm text-red-600">
          {zh ? '播放失败，请重试。' : 'Playback failed. Please try again.'}
        </p>
      )}
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl font-black">
            {zh ? '我的收藏' : 'Collections'}
          </h2>
          <select
            className="h-11 max-w-full rounded-lg border bg-transparent px-2 text-base"
            value={language}
            aria-label={zh ? '收藏语言' : 'Collection language'}
            onChange={(event) => {
              speaker.stop();
              setLanguage(event.target.value);
              setFilter('');
            }}
          >
            {languages.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
        {items ? (
          <>
            <Tabs
              value={kind}
              onValueChange={(value) => {
                speaker.stop();
                setKind(value);
                setFilter('');
              }}
            >
              <TabsList className="my-3 grid h-12 w-full grid-cols-2 rounded-xl">
                {[zh ? '单词' : 'Words', zh ? '句子' : 'Sentences'].map(
                  (label, index) => (
                    <TabsTrigger
                      className="h-full px-1"
                      key={label}
                      value={String(index)}
                    >
                      {label} ·{' '}
                      {saved.filter((row) => row.type === String(index)).length}
                    </TabsTrigger>
                  )
                )}
              </TabsList>
            </Tabs>
            <Input
              type="search"
              className="h-11 rounded-xl"
              aria-label={zh ? '搜索收藏' : 'Search collections'}
              placeholder={zh ? '搜索收藏' : 'Search collections'}
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
            {!!filtered.length && (
              <Dialog onOpenChange={() => speaker.stop()}>
                <DialogTrigger asChild>
                  <Button className="mt-3 min-h-11 w-full rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
                    {zh ? '开始复习' : 'Review cards'} · {filtered.length}
                  </Button>
                </DialogTrigger>
                <DialogContent className="max-h-[90dvh] overflow-auto rounded-3xl">
                  <ReviewCards
                    items={filtered}
                    play={play}
                    stop={speaker.stop}
                    failed={speaker.failed}
                  />
                </DialogContent>
              </Dialog>
            )}
            <div className="mt-2 max-h-[32rem] divide-y overflow-auto">
              {filtered.map((row) =>
                entry(
                  row.word.word,
                  language,
                  kind,
                  kind === '0' ? row.word : undefined,
                  row
                )
              )}
              {!filtered.length && (
                <p className="py-5 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  {filter.trim()
                    ? zh
                      ? '没有匹配结果'
                      : 'No matches'
                    : zh
                      ? '暂无收藏'
                      : 'Nothing saved here yet.'}
                </p>
              )}
            </div>
          </>
        ) : (
          <button className="mt-4 underline" onClick={() => location.reload()}>
            {zh ? '加载失败，重试' : 'Could not load collections. Retry'}
          </button>
        )}
      </section>
    </div>
  );
}

function ReviewCards({
  items,
  play,
  stop,
  failed,
}: {
  items: SavedItem[];
  play: (text: string, lang: string) => React.ReactNode;
  stop: () => void;
  failed: boolean;
}) {
  const zh = useLocale() === 'zh';
  const [index, setIndex] = useState(0);
  const [show, setShow] = useState(false);
  const item = items[index % items.length];
  const word = item.word;
  return (
    <>
      <DialogTitle>
        {zh ? '复习收藏' : 'Review cards'} · {index + 1}/{items.length}
      </DialogTitle>
      <DialogDescription>
        {zh
          ? '先自己说一遍，再查看释义。'
          : 'Say it aloud, then check the meaning.'}
      </DialogDescription>
      <div className="rounded-2xl bg-emerald-50 p-5 text-center dark:bg-white/5">
        <p className="text-xl font-bold wrap-anywhere" dir="auto">
          {word.word}
        </p>
        {play(word.word, item.language)}
        {failed && (
          <p role="alert">
            {zh ? '播放失败，请重试。' : 'Playback failed. Try again.'}
          </p>
        )}
        {show && (
          <div className="space-y-2 border-t pt-4">
            <p>
              {word.target_meaning ||
                word.target_sentence ||
                (zh ? '暂无译文' : 'No translation saved')}
            </p>
            {word.sentence && word.sentence !== word.word && (
              <p className="text-sm">{word.sentence}</p>
            )}
          </div>
        )}
      </div>
      <Button variant="outline" onClick={() => setShow(!show)}>
        {show
          ? zh
            ? '隐藏释义'
            : 'Hide meaning'
          : zh
            ? '查看释义'
            : 'Show meaning'}
      </Button>
      <Button
        className="bg-emerald-700 text-white hover:bg-emerald-800"
        onClick={() => {
          stop();
          setShow(false);
          setIndex((index + 1) % items.length);
        }}
      >
        {index + 1 === items.length
          ? zh
            ? '再复习一遍'
            : 'Review again'
          : zh
            ? '下一张'
            : 'Next card'}
      </Button>
    </>
  );
}

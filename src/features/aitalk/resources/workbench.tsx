'use client';

import { useRef, useState } from 'react';
import { ArrowRight, Check, RotateCcw } from 'lucide-react';

import { VoiceControls } from '../ui/guest-practice';
import { clock, estimate, wordCount } from './measure';
import type { QuizItem } from './questions';
import type { Pair, Scene } from './scenarios';

const primary =
  'inline-flex items-center justify-center gap-2 rounded-full bg-emerald-800 px-5 min-h-11 font-semibold text-white hover:bg-emerald-950 disabled:opacity-45';
const secondary =
  'inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4 min-h-11 disabled:opacity-50';
const field =
  'mt-2 block w-full rounded-xl border border-zinc-300 bg-transparent p-3 text-base dark:border-zinc-600';
const note =
  'mt-4 rounded-2xl bg-emerald-50 p-4 text-sm leading-6 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100';
function Progress({
  value,
  total,
  title,
}: {
  value: number;
  total: number;
  title: string;
}) {
  return (
    <div className="mb-5">
      <div className="mb-3 flex items-center justify-between gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
        <span>{title}</span>
        <span className="tabular-nums">
          {value} / {total}
        </span>
      </div>
      <div aria-hidden className="flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={
              'h-1.5 flex-1 rounded-full ' +
              (i < value ? 'bg-emerald-600' : 'bg-zinc-200 dark:bg-zinc-700')
            }
          />
        ))}
      </div>
    </div>
  );
}
function Again({ zh, reset }: { zh: boolean; reset: () => void }) {
  return (
    <button type="button" className={primary + ' mt-5'} onClick={reset}>
      <RotateCcw size={16} />
      {zh ? '再练一次' : 'Try again'}
    </button>
  );
}
export function Quiz({
  zh,
  items,
  level = false,
  pronunciation = false,
}: {
  zh: boolean;
  items: QuizItem[];
  level?: boolean;
  pronunciation?: boolean;
}) {
  const [answers, setAnswers] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const item = items[index],
    answer = answers[index];
  const mistakes = items.filter((x, i) => answers[i] !== x.correct);
  const score = items.length - mistakes.length;
  function move(i: number) {
    setIndex(i);
    pane.current?.focus();
  }
  const l = zh ? 1 : 0;
  const result = level
    ? score < 4
      ? zh
        ? '从基础句型开始'
        : 'Start with basic sentence patterns'
      : score < 8
        ? zh
          ? '练习衔接日常对话'
          : 'Connect everyday conversations'
        : zh
          ? '挑战语气和推断题'
          : 'Work on nuance and inference'
    : score === items.length
      ? zh
        ? '试着不看选项复述。'
        : 'Try recalling the answers without choices.'
      : zh
        ? '用下面的错题做一次针对性复习。'
        : 'Revisit the missed items below before your next attempt.';
  return (
    <div ref={pane} tabIndex={-1} className="outline-none" data-lab="quiz">
      {!item ? (
        <div data-result>
          <p className="text-sm font-semibold">
            {pronunciation
              ? zh
                ? '辨音知识得分'
                : 'Sound knowledge score'
              : zh
                ? '本轮得分'
                : 'Your score'}
          </p>
          <p className="mt-2 text-4xl font-semibold tabular-nums">
            {score} / {items.length}
          </p>
          <p className="mt-2 font-medium">{result}</p>
          {level && (
            <p className="mt-2 text-sm">
              {zh
                ? '练习建议仅基于本轮选择题，不能换算为 CEFR 等级。'
                : 'A practice suggestion based on these answers only. No CEFR level is awarded.'}
            </p>
          )}
          {mistakes.map((x) => (
            <details
              key={x.prompt}
              className="mt-3 rounded-lg border p-3 text-sm"
            >
              <summary className="cursor-pointer font-semibold" lang="en">
                {x.prompt}
              </summary>
              <p className="my-2" lang="en">
                {x.audio} ✓ {x.choices[x.correct]}
              </p>
              {x.reason[l]}
            </details>
          ))}
          <Again
            zh={zh}
            reset={() => {
              setAnswers([]);
              move(0);
            }}
          />
        </div>
      ) : (
        <>
          <Progress
            value={index + 1}
            total={items.length}
            title={zh ? '选择最佳答案' : 'Choose the best answer'}
          />
          <p
            className="mb-4 text-xl leading-snug font-semibold tracking-tight sm:text-2xl"
            lang="en"
          >
            {item.prompt}
          </p>
          {(item.audio || pronunciation) && (
            <div className="mb-4">
              <VoiceControls
                key={index}
                zh={zh}
                question={item.audio || item.choices.join('. ')}
                onBusy={setBusy}
              />
              {item.audio && (
                <details key={item.prompt} className="mt-2 text-sm">
                  <summary className="cursor-pointer underline">
                    {zh
                      ? '查看原文（无声音时可用）'
                      : 'Show transcript or use without sound'}
                  </summary>
                  <p lang="en" className="mt-2">
                    {item.audio}
                  </p>
                </details>
              )}
            </div>
          )}
          <div className="grid gap-2">
            {item.choices.map((c, i) => {
              const done = answer !== undefined;
              const good = done && i === item.correct;
              return (
                <button
                  type="button"
                  data-option={i}
                  key={c}
                  aria-pressed={answer === i}
                  disabled={done}
                  onClick={() => setAnswers([...answers, i])}
                  className={
                    'flex min-h-12 items-center gap-3 rounded-xl border p-3 text-left font-medium ' +
                    (good
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-950'
                      : answer === i
                        ? 'border-amber-500 bg-amber-50 text-amber-950'
                        : 'border-zinc-200 enabled:hover:border-emerald-600 dark:border-zinc-700')
                  }
                  lang="en"
                >
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-zinc-100 text-sm font-bold text-zinc-800">
                    {good ? <Check size={15} /> : String.fromCharCode(65 + i)}
                  </span>
                  {c}
                </button>
              );
            })}
          </div>
          <div aria-live="polite">
            {answer !== undefined && (
              <div className={note}>
                <strong>
                  {answer === item.correct
                    ? zh
                      ? '答对了。'
                      : 'Correct. '
                    : (zh ? '正确答案是 ' : 'The answer is ') +
                      item.choices[item.correct] +
                      (zh ? '。' : ' · ')}
                </strong>
                {item.reason[l]}
              </div>
            )}
          </div>
          <button
            type="button"
            data-next
            disabled={busy || answer === undefined}
            className={primary + ' mt-4 w-full'}
            onClick={() => move(index + 1)}
          >
            {index === items.length - 1
              ? zh
                ? '查看成绩和复习建议'
                : 'See results'
              : zh
                ? '下一题'
                : 'Next question'}
            <ArrowRight size={16} />
          </button>
        </>
      )}
    </div>
  );
}

type Mode = 'speaking' | 'shadowing' | 'dialogue';
const checks: Record<Mode, Pair[]> = {
  speaking: [
    ['I answered the question directly.', '直接回答了问题。'],
    ['I added a specific reason or detail.', '补充了具体细节或理由。'],
    ['I finished within the time limit.', '在规定的时间内说完。'],
  ],
  shadowing: [
    ['I kept the stressed words clear.', '读清了重读词。'],
    ['I matched the pauses between phrases.', '停顿与示范基本一致。'],
    ['I could repeat it without the text.', '可以不看原文复述。'],
  ],
  dialogue: [
    ['I answered the speaker’s request.', '回应了对方的请求。'],
    ['I included a detail of my own.', '加入了自己的信息。'],
    ['I left room for another turn.', '为下一轮对话留出了空间。'],
  ],
};
export function Rehearsal({
  zh,
  rounds,
  mode,
}: {
  zh: boolean;
  rounds: Scene[];
  mode: Mode;
}) {
  const l = zh ? 1 : 0;
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState(false);
  const [points, setPoints] = useState<number[]>([]);
  const [checked, setChecked] = useState<boolean[]>([false, false, false]);
  const [hidden, setHidden] = useState(false);
  const pane = useRef<HTMLDivElement>(null);
  const shadow = mode === 'shadowing',
    dialogue = mode === 'dialogue';
  const round = rounds[index];
  const line = round && (shadow ? round.reply : round.prompt);
  const total = points.reduce((sum, n) => sum + n, 0);
  function move(n: number) {
    setChecked([false, false, false]);
    setHidden(false);
    setIndex(n);
    pane.current?.focus();
  }
  return (
    <div data-lab={mode} tabIndex={-1} ref={pane} className="outline-none">
      {!round ? (
        <div data-result>
          <p className="font-semibold">
            {zh ? '自评完成项' : 'Self-checks completed'}
          </p>
          <div className="mt-3 text-4xl font-semibold">
            {total} / {rounds.length * 3}
          </div>
          <ul className="mt-5 space-y-2">
            {rounds.map((s, i) => (
              <li key={s.prompt} className="flex justify-between gap-2 text-sm">
                <span>{s.name[l]}</span>
                <strong>{points[i]} / 3</strong>
              </li>
            ))}
          </ul>
          <p className={note}>
            {total === rounds.length * 3
              ? zh
                ? '下一轮把人名、时间或地点换掉，不看文字再说一次。'
                : 'Repeat without the text. Change a name, time or place to make the line yours.'
              : (zh
                  ? '下一轮先练这一项。'
                  : 'Start your next attempt with this scene. ') +
                rounds[points.indexOf(Math.min(...points))].name[l]}
          </p>
          <Again
            zh={zh}
            reset={() => {
              setPoints([]);
              move(0);
            }}
          />
        </div>
      ) : (
        <>
          <Progress
            value={index + 1}
            total={rounds.length}
            title={round.name[l]}
          />
          <p
            lang={hidden ? undefined : 'en'}
            className="mb-3 text-xl leading-snug font-semibold tracking-tight sm:text-2xl"
          >
            {hidden
              ? zh
                ? '听录音，试着不看原文复述。'
                : 'Listen and repeat from memory.'
              : line}
          </p>
          {shadow && (
            <button
              className={secondary}
              type="button"
              onClick={() => setHidden(!hidden)}
            >
              {hidden
                ? zh
                  ? '显示原文'
                  : 'Show text'
                : zh
                  ? '隐藏原文'
                  : 'Hide text'}
            </button>
          )}
          <VoiceControls
            key={line}
            question={line}
            answer={shadow ? undefined : round.reply}
            zh={zh}
            timed={!shadow}
            limit={shadow ? 30 : 45}
            onBusy={setBusy}
          />
          {!shadow && (
            <details key={index} className="mt-3 text-sm">
              <summary className="cursor-pointer underline">
                {zh ? '查看示范与提示' : 'Show model and tip'}
              </summary>
              <p className="my-2 font-medium" lang="en">
                {round.reply}
              </p>
              {round.listenFor[l]}
            </details>
          )}
          <label className="mt-4 block text-sm font-medium">
            {zh
              ? '提示词（选填，换题清空）'
              : 'Cue words (optional, cleared when you move on)'}
            <textarea
              key={index}
              rows={1}
              maxLength={320}
              className={field}
              placeholder={zh ? '写下两三个关键词…' : 'Two or three reminders…'}
            />
          </label>
          <fieldset className="mt-4 grid gap-1 text-sm">
            <legend className="mb-2 font-semibold">
              {zh
                ? '回听自评，勾选做到的项目'
                : 'Self-assessment · tick what you did'}
            </legend>
            {checks[mode].map(([en, cn], i) => (
              <label
                key={en}
                className="flex min-h-8 cursor-pointer items-center gap-2"
              >
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-emerald-700"
                  checked={checked[i]}
                  onChange={() =>
                    setChecked(checked.map((x, j) => (j === i ? !x : x)))
                  }
                />
                {zh ? cn : en}
              </label>
            ))}
          </fieldset>
          <button
            type="button"
            data-next
            className={primary + ' mt-4 w-full'}
            disabled={busy}
            onClick={() => {
              setPoints([...points, checked.filter(Boolean).length]);
              move(index + 1);
            }}
          >
            {index === rounds.length - 1
              ? zh
                ? '查看自评结果'
                : 'See self-assessment'
              : dialogue
                ? zh
                  ? '练习追问'
                  : 'Try the follow-up'
                : zh
                  ? '下一段'
                  : 'Next round'}
            <ArrowRight size={16} />
          </button>
        </>
      )}
    </div>
  );
}
export function Calculator({ zh }: { zh: boolean }) {
  const [script, setScript] = useState('');
  const [speed, setSpeed] = useState('130');
  const [pause, setPause] = useState('0');
  const count = wordCount(script);
  const seconds =
    pause.trim() === '' ? null : estimate(count, Number(speed), Number(pause));
  return (
    <div data-lab="calculator">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="speech" className="font-semibold">
          {zh ? '英文讲稿' : 'Your English script'}
        </label>
        <button
          className={secondary}
          type="button"
          onClick={() => {
            setScript(
              'Today I want to share one small change. We moved our weekly meeting to the morning, and now everyone has time to act on the decisions before lunch. What would you change about your own meetings?'
            );
          }}
        >
          {zh ? '填入示例' : 'Load example'}
        </button>
      </div>
      <textarea
        id="speech"
        value={script}
        onChange={(e) => setScript(e.target.value)}
        rows={5}
        className={field}
        placeholder={zh ? '粘贴或输入英文讲稿…' : 'Paste or type a speech…'}
      />
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <label>
          {zh ? '每分钟词数' : 'Words per minute'}
          <input
            type="number"
            min="40"
            max="300"
            value={speed}
            onChange={(e) => setSpeed(e.target.value)}
            className={field}
          />
        </label>
        <label>
          {zh ? '额外停顿（秒）' : 'Extra pauses (sec)'}
          <input
            type="number"
            min="0"
            max="600"
            step="any"
            value={pause}
            onChange={(e) => setPause(e.target.value)}
            className={field}
          />
        </label>
      </div>
      <div className={note} aria-live="polite" data-result>
        {seconds === null ? (
          zh ? (
            '语速请输入 40 至 300，停顿请输入 0 至 600 秒。'
          ) : (
            'Use 40–300 words per minute and 0–600 seconds of pauses.'
          )
        ) : (
          <>
            <span>
              {zh ? '预计时长 · 分钟和秒' : 'Estimated time · min and sec'}
            </span>
            <output className="my-1 block text-4xl font-semibold tabular-nums">
              {clock(seconds)}
            </output>
            {count} {zh ? '词' : 'words'} · {speed} WPM
          </>
        )}
      </div>
      <div className="mt-3 flex flex-wrap justify-between gap-2">
        {[100, 130, 160].map((n) => (
          <button
            type="button"
            key={n}
            aria-pressed={Number(speed) === n}
            className={secondary}
            onClick={() => setSpeed(String(n))}
          >
            {n} WPM
          </button>
        ))}
        <button
          type="button"
          className={secondary}
          onClick={() => {
            setScript('');
            setPause('0');
            setSpeed('130');
          }}
        >
          {zh ? '重置' : 'Reset'}
        </button>
      </div>
    </div>
  );
}

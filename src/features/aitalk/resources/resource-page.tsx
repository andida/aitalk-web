import { ArrowUpRight, AudioLines, Check, ChevronRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { envConfigs } from '@/config';

import { withLocale } from '../lib/paths';
import {
  compareLinks,
  headings,
  resources,
  toolLinks,
  type ComparisonSlug,
  type Section,
  type ToolSlug,
} from '../lib/resource-links';
import { PracticeFAQ } from '../ui/practice-notes';
import { StructuredData } from '../ui/structured-data';
import { resolve } from './catalog';
import { Comparison, Trial } from './comparison';
import { guides, roundup } from './guides';
import { body, card, heading, inline } from './reading';
import { Exercise, ToolNotes } from './tool-page';
import { tools } from './tools';

function Directory({ section, zh }: { section: Section; zh: boolean }) {
  const entries = Object.keys(resources[section]).map((slug) =>
    resolve(section, slug, zh)
  );
  const compare = section === 'compare';
  const qa = zh
    ? [
        [
          compare ? '先看哪一份对比？' : '第一次从哪里开始？',
          compare
            ? '先看选型指南，按发音、习惯、真人互动或场景练习确定目标。已有常用软件时，直接打开对应对比，带着相同任务试说两次。'
            : '如果没有明确目标，先做十题英语水平测试。读懂了却来不及回答时，可以转到英语口语测试。经常漏听时间和地点时，先做英语听力测试。',
        ],
        [
          '如何使用免费练习？',
          '点击任意卡片即可开始，页面无需登录，结果只在当前页面显示。语音功能取决于设备能力，录音时需要麦克风权限。',
        ],
        [
          '如何继续练习？',
          '先回顾一个最难的例子，换成自己的经历再试。想要继续开放式 AI 对话，可登录后使用账户额度。',
        ],
      ]
    : [
        [
          compare
            ? 'Which guide should I open first?'
            : 'Where should I start?',
          compare
            ? 'Start with the selection guide and decide whether you need help with delivery, consistency, human interaction or a particular situation. If you already use an app, open its guide and try the same task twice.'
            : 'Start with ten level questions if you are unsure. If you understand the question but struggle to answer quickly, move to the speaking test. Choose listening if you often miss times and places.',
        ],
        [
          'How do I use the free practice?',
          'Choose any activity and begin without signing in. Results stay on the current page. Audio support depends on your device and recording requires microphone permission.',
        ],
        [
          'What comes next?',
          'Take the hardest example and personalize it with details from your life. For an open conversation with an AI partner, sign in and use your account credits.',
        ],
      ];
  return (
    <>
      <section>
        <h2 className={heading}>
          {zh
            ? compare
              ? '按产品选择口语练习'
              : '选择今天的练习'
            : compare
              ? 'Choose a speaking guide'
              : 'Choose a skill to practice'}
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          {entries.map((e, i) => (
            <Link
              prefetch={false}
              className={card + ' group transition hover:border-emerald-600'}
              key={e.path}
              href={e.path}
            >
              <div className="mb-5 flex items-center justify-between text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                <span>
                  {String(i + 1).padStart(2, '0')}　{e.theme}
                </span>
                <ArrowUpRight
                  className="transition-transform group-hover:translate-x-1"
                  size={20}
                />
              </div>
              <h3 className="mb-2 text-xl font-semibold">{e.keyword}</h3>
              <p className={body}>{e.intro}</p>
            </Link>
          ))}
        </div>
      </section>
      <section>
        <h2 className={heading}>
          {headings[section][zh ? 1 : 0]}
          {zh ? '体验示例' : ' sample session'}
        </h2>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            {compare ? (
              <>
                <p className={body}>
                  {zh
                    ? '先用两次问路对话试一试对比方法。第一轮把路线说清楚，第二轮应对新问题。记录下需要听示范的时刻，换一款软件，用相同任务再试一次。'
                    : 'Try the comparison method with a two-turn exchange about directions. Give the route first and handle a follow-up next. Note when you need the model, then repeat the task with another service.'}
                </p>
                <p className={body}>
                  {zh
                    ? '比较练习时，给两款软件留出同样的时间。记录开口前需要操作几步、你实际说了多久，以及练习结束后能否说出一句更清楚的话。'
                    : 'Give each app the same amount of time. Track how many steps it takes to start talking, how long you actually speak and whether you leave with one sentence you can say more clearly.'}
                </p>
              </>
            ) : (
              <>
                <p className={body}>
                  {zh
                    ? '不知道从哪个工具开始时，可以先试试三轮开口练习。第一轮讲一个熟悉的日常习惯，第二轮说一段工作经历，最后给出一个观点和理由。每轮都有示范，可以先录下自己的回答再比较。'
                    : 'Unsure which free English tools to try? Start with three short speaking tasks. Describe a familiar routine, explain a decision at work and give a reason for an opinion. Each round includes a model you can listen to after recording your own answer.'}
                </p>
                <p className={body}>
                  {zh
                    ? '听不懂提问时先练听力。知道答案却总找不到合适的词，可以试试词汇题。句子想好了但说不流畅，试着跟读并模仿停顿。经常超时，可把英文回答输入时长计算器，检查一个例子需要讲多久。'
                    : 'If the question was hard to follow, try listening next. When you know what to say but lack the words, try vocabulary. If you can write a sentence but stumble over it, shadow the speaker and copy the pauses. If you run out of time, paste your answer into the calculator and see how long one example takes to deliver.'}
                </p>
              </>
            )}
            <p className={body}>
              {zh
                ? '试着只用两个提示词。第一遍直接开口，第二遍听示范，第三遍换一个时间、地点或理由。记下自己在哪一遍能不看文字讲清意思。'
                : 'Limit yourself to two cue words. Speak once without a script, listen to the sample and then change a time, place or reason. Notice which version you can deliver without looking at the words.'}
            </p>
            <p className={body}>
              {zh
                ? '回听时先判断对方是否能理解你希望他做什么，再关注单词和语法。如果只能修改一句话，优先修改会让听者误解的部分。'
                : 'On replay, check whether a listener would know what you want them to do. Look at individual words and grammar afterward. If you can change just one sentence, prioritize the part that could lead to a misunderstanding.'}
            </p>
          </div>
          <div className={card}>
            {compare ? (
              <Trial
                id={roundup}
                zh={zh}
                keyword={compareLinks[roundup][zh ? 1 : 0]}
              />
            ) : (
              <Exercise
                id="english-speaking-test"
                zh={zh}
                keyword={toolLinks['english-speaking-test'][zh ? 1 : 0]}
              />
            )}
          </div>
        </div>
      </section>
      <PracticeFAQ zh={zh} questions={qa} />
    </>
  );
}
function NextSteps({
  section,
  slug,
  zh,
}: {
  section: Section;
  slug?: string;
  zh: boolean;
}) {
  const l = zh ? 1 : 0;
  const related: Record<ToolSlug, ComparisonSlug> = {
    'english-level-test': roundup,
    'english-speaking-test': 'talkpal-alternative',
    'english-listening-test': 'pimsleur-alternative',
    'english-shadowing-practice': 'praktika-alternative',
    'english-grammar-test': 'busuu-alternative',
    'english-pronunciation-test': 'elsa-speak-alternative',
    'english-vocabulary-test': 'memrise-alternative',
    'speaking-time-calculator': 'loora-alternative',
  };
  const tool = section === 'tools' && slug ? (slug as ToolSlug) : undefined;
  const target: ToolSlug = tool
    ? tools[tool].next
    : slug && slug !== roundup
      ? guides[slug as keyof typeof guides].related
      : 'english-speaking-test';
  const alternatives: Partial<Record<ToolSlug, ComparisonSlug>> = {
    'english-vocabulary-test': 'duolingo-alternative',
    'english-grammar-test': 'babbel-alternative',
    'english-shadowing-practice': 'hellotalk-alternative',
    'english-speaking-test': 'cambly-alternative',
  };
  const alternative = tool && alternatives[tool];
  const more = alternative
    ? [alternative]
    : slug === roundup
      ? Object.values(alternatives)
      : [];
  const compare = tool
    ? related[tool]
    : slug === roundup
      ? 'chatgpt-vs-aitalk'
      : roundup;
  return (
    <section>
      <h2 className={heading}>
        {zh ? '接下来练什么' : 'Where to practice next'}
      </h2>
      <div className="flex flex-wrap gap-3">
        {[
          ['/tools/' + target, toolLinks[target][l]],
          ['/compare/' + compare, compareLinks[compare][l]],
          ...more.map((key) => ['/compare/' + key, compareLinks[key][l]]),
          ['/ai-speaking-partner', zh ? 'AI 英语语伴' : 'AI speaking partner'],
          [
            '/' + (section === 'tools' ? 'compare' : 'tools'),
            headings[section === 'tools' ? 'compare' : 'tools'][l],
          ],
        ].map(([url, title]) => (
          <Link
            className="inline-flex items-center gap-2 rounded-full border border-zinc-400/60 px-4 py-3 text-sm font-medium hover:border-emerald-600"
            href={url}
            key={url}
          >
            {title}
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </div>
      <div className="mt-9 rounded-3xl bg-emerald-950 p-6 text-white sm:p-9">
        <h3 className="text-2xl font-semibold">
          {zh ? '想试试真实的追问？' : 'Ready for an unscripted question?'}
        </h3>
        <p className="my-4 max-w-xl text-emerald-50">
          {zh
            ? '登录 AITalk，带着刚练过的话题开始自由对话。AI 对话使用账户额度。'
            : 'Sign in to AITalk and take today’s topic into a live AI conversation. Free talk uses your account credits.'}
        </p>
        <div className="flex flex-wrap items-center gap-5">
          <Link
            className="rounded-full bg-white px-5 py-3 font-semibold text-emerald-950"
            href="/login?redirect=/practice"
          >
            {zh ? '登录开始对话' : 'Sign in to start talking'}
          </Link>
          <Link
            className="text-sm underline underline-offset-4"
            href="/pricing"
          >
            {zh ? '查看额度和方案' : 'Check credits and plans'}
          </Link>
        </div>
      </div>
    </section>
  );
}
export function ResourcePage({
  section,
  slug,
  locale,
}: {
  section: Section;
  slug?: string;
  locale: string;
}) {
  const zh = locale === 'zh',
    l = zh ? 1 : 0;
  const e = resolve(section, slug, zh),
    { keyword } = e;
  const crumbs = [
    ['AITalk', '/'],
    [headings[section][l], '/' + section],
    ...(slug ? [[keyword, e.path]] : []),
  ];
  const width = slug ? 'max-w-4xl' : 'max-w-6xl';
  const isTool = section === 'tools';
  return (
    <main className="bg-[#f6f8f4] px-4 pt-24 pb-20 text-zinc-950 sm:px-8 sm:pt-28 dark:bg-zinc-950 dark:text-white">
      <StructuredData
        data={{
          '@type': 'BreadcrumbList',
          itemListElement: crumbs.map(([name, path], i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name,
            item: new URL(withLocale(path, locale), envConfigs.app_url).href,
          })),
        }}
      />
      <div className="mx-auto max-w-6xl">
        <nav
          aria-label={zh ? '页面路径' : 'Breadcrumb'}
          className="mb-7 flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-600 sm:text-sm dark:text-zinc-300"
        >
          {crumbs.map(([label, path], i) =>
            i === crumbs.length - 1 ? (
              <span key={path} aria-current="page">
                {label}
              </span>
            ) : (
              <span key={path} className="inline-flex items-center gap-2">
                <Link className="hover:underline" href={path}>
                  {label}
                </Link>
                <ChevronRight size={14} />
              </span>
            )
          )}
        </nav>
        <div
          className={
            slug
              ? 'grid items-start gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-14'
              : 'max-w-3xl'
          }
        >
          <div className="lg:pt-8">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1.5 text-sm font-semibold text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200">
              <AudioLines size={17} />
              {e.theme}
            </div>
            <h1 className="text-4xl leading-[1.07] font-semibold tracking-tight [text-wrap:balance] sm:text-6xl">
              {slug === 'english-speaking-test'
                ? zh
                  ? '免费英语口语测试'
                  : 'Free English Speaking Test'
                : keyword}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-700 sm:text-lg dark:text-zinc-300">
              {zh
                ? '本页提供' + keyword + '。'
                : isTool
                  ? slug
                    ? 'Free ' + keyword + '. '
                    : keyword + '. '
                  : keyword + ' — '}
              {e.intro}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
              {[
                zh ? '免登录' : 'No sign-up',
                zh ? '免费体验' : 'Free to try',
                zh ? '可反复练习' : 'Unlimited retries',
              ].map((label) => (
                <span key={label} className="inline-flex items-center gap-1">
                  <Check className="text-emerald-600" size={16} />
                  {label}
                </span>
              ))}
            </div>
            {slug === 'english-speaking-test' && (
              <a
                href="#try"
                data-pvuv-event="trial_cta"
                data-pvuv-placement="speaking_test"
                className="mt-5 mr-4 inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-800 px-5 font-semibold text-white hover:bg-emerald-900"
              >
                {zh ? '开始免费口语测试' : 'Start the free test'}{' '}
                <ArrowUpRight size={16} />
              </a>
            )}
            {slug && (
              <a
                className={inline + ' mt-7 hidden text-sm lg:inline-block'}
                href="#guide"
              >
                {zh
                  ? isTool
                    ? '查看使用说明'
                    : '查看选择建议'
                  : isTool
                    ? 'Read the instructions'
                    : 'Read the comparison'}{' '}
                ↓
              </a>
            )}
          </div>
          {slug && (
            <section
              id="try"
              aria-label={zh ? '免费体验' : 'Free practice'}
              className={
                card +
                ' min-w-0 scroll-mt-24 shadow-[0_15px_50px_-24px_rgba(20,80,52,0.24)]'
              }
            >
              {isTool ? (
                <Exercise id={slug as ToolSlug} zh={zh} keyword={keyword} />
              ) : (
                <Trial id={slug as ComparisonSlug} zh={zh} keyword={keyword} />
              )}
            </section>
          )}
        </div>
      </div>
      <div
        id="guide"
        className={
          'mx-auto mt-14 scroll-mt-24 space-y-14 border-t border-zinc-300 pt-10 dark:border-white/15 ' +
          width
        }
      >
        {!slug ? (
          <Directory section={section} zh={zh} />
        ) : isTool ? (
          <ToolNotes id={slug as ToolSlug} zh={zh} keyword={keyword} />
        ) : (
          <Comparison id={slug as ComparisonSlug} zh={zh} keyword={keyword} />
        )}
        {slug && (
          <a href="#try" className={inline}>
            {zh ? '返回' + keyword + '体验' : 'Back to ' + keyword} ↑
          </a>
        )}
        <NextSteps section={section} slug={slug} zh={zh} />
      </div>
    </main>
  );
}

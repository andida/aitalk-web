import { Fragment } from 'react';
import { ArrowRight } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

import { examAudio } from '../lib/exam-audio';
import { ExamAudioProvider, ExamPlayer } from './exam-player';
import { ieltsLesson } from './ielts-lesson';
import { PracticeFAQ } from './practice-notes';
import { PracticeStudio } from './practice-studio';
import { GuideBreadcrumb } from './structured-data';
import { toeflLesson } from './toefl-lesson';
import { tutorLesson } from './tutor-lesson';

const lessons = { toefl: toeflLesson, ielts: ieltsLesson, tutor: tutorLesson };
const heading = 'text-2xl font-semibold tracking-tight sm:text-3xl';
const body = 'mt-4 leading-7 text-zinc-700 dark:text-zinc-300';
const underline =
  'font-semibold underline underline-offset-4 decoration-emerald-600/60';

export function PracticeLesson({
  kind,
  locale,
}: {
  kind: keyof typeof lessons;
  locale: string;
}) {
  const zh = locale === 'zh';
  const lesson = lessons[kind](zh);
  const tracks = kind === 'tutor' ? undefined : examAudio[kind];
  const Playback = tracks ? ExamAudioProvider : Fragment;
  return (
    <main className="bg-[#f7f8f4] px-5 pt-24 pb-20 text-zinc-950 sm:pt-28 dark:bg-zinc-950 dark:text-white">
      <Playback>
        <div className="mx-auto max-w-6xl">
          <nav
            aria-label={zh ? '面包屑导航' : 'Breadcrumb'}
            className="mb-6 text-sm"
          >
            <Link
              href="/"
              className="font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
            >
              AITalk
            </Link>
            <span aria-hidden="true" className="mx-3">
              /
            </span>
            <span aria-current="page">{lesson.label}</span>
          </nav>
          <div className="grid items-start gap-7 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
            <header className="lg:pt-12">
              <p className="mb-4 flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-300">
                <span className="size-2 rounded-full bg-emerald-600" />
                {zh ? '免费试练 · 无需登录' : 'Free practice · No sign-in'}
              </p>
              <h1 className="text-4xl leading-[1.1] font-semibold tracking-tight text-balance sm:text-5xl lg:text-6xl">
                {lesson.title}
              </h1>
              <p className={body + ' sm:text-lg'}>{lesson.intro}</p>
              {kind === 'tutor' && (
                <a
                  href="#try"
                  data-pvuv-event="trial_cta"
                  data-pvuv-placement="tutor"
                  className="mt-4 mr-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-800 px-5 font-semibold text-white hover:bg-emerald-900"
                >
                  {zh ? '开始免费小课' : 'Try a free lesson'}{' '}
                  <ArrowRight size={16} />
                </a>
              )}
              <a
                href="#examples"
                className={
                  underline + ' mt-3 inline-flex min-h-11 items-center gap-2'
                }
              >
                {zh ? '查看示范与讲解' : 'Read examples and tips'}{' '}
                <ArrowRight className="size-4 rotate-90" />
              </a>
            </header>
            <PracticeStudio
              tutor={kind === 'tutor'}
              audio={tracks}
              tasks={lesson.tasks.map(
                ({
                  label,
                  question,
                  seconds,
                  prep,
                  repeat,
                  hint,
                  sample,
                  checks,
                }) => ({
                  label,
                  question,
                  seconds,
                  prep,
                  repeat,
                  hint,
                  sample,
                  checks,
                })
              )}
              zh={zh}
            />
          </div>
          <div className="mx-auto mt-16 max-w-3xl space-y-14">
            <section>
              <h2 className={heading}>{lesson.heading}</h2>
              <p className={body}>{lesson.guide}</p>
              {lesson.source && (
                <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                  {zh
                    ? '本站为独立练习工具，题目由 AITalk 原创。考试形式请参考 '
                    : 'These are independent exercises written by AITalk. For the official format, see '}
                  <a className={underline} href={lesson.source[1]}>
                    {lesson.source[0]}
                  </a>
                  {zh ? '。' : '.'}
                </p>
              )}
            </section>
            <section className="scroll-mt-24" id="examples">
              <h2 className={heading}>{lesson.examples}</h2>
              {lesson.tasks.map((task, i) => (
                <article
                  className="mt-8 border-t border-zinc-300 pt-7 dark:border-zinc-700"
                  key={task.label}
                >
                  <h3 className="mb-5 flex items-baseline gap-3 text-xl font-semibold">
                    <span className="font-mono text-sm text-emerald-700 dark:text-emerald-300">
                      0{i + 1}
                    </span>
                    {task.focus}
                  </h3>
                  <div className="rounded-2xl bg-emerald-950 p-4 text-white sm:p-6">
                    <p className="mb-2 text-sm font-semibold text-emerald-200">
                      {task.repeat
                        ? zh
                          ? '跟读原句'
                          : 'Sentence'
                        : zh
                          ? '问题'
                          : 'Prompt'}
                    </p>
                    <p lang="en" className="text-lg leading-7 font-medium">
                      {task.question}
                    </p>
                    {tracks && (
                      <div className="mt-4">
                        <ExamPlayer audio={tracks[i]} zh={zh} />
                      </div>
                    )}
                    {!task.repeat && (
                      <>
                        <p className="mt-5 mb-2 text-sm font-semibold text-emerald-200">
                          {zh ? '参考回答' : 'Sample reply'}
                        </p>
                        <p className="leading-7" lang="en">
                          {task.sample}
                        </p>
                      </>
                    )}
                  </div>
                  <p className={body}>{task.coaching}</p>
                  <p className={body}>
                    <strong>{zh ? '换个条件再试。' : 'Try again. '}</strong>
                    {task.retry}
                  </p>
                </article>
              ))}
              <a className={underline + ' mt-6 inline-block'} href="#try">
                {zh ? '回到练习区' : 'Back to the practice timer'}
              </a>
            </section>
            <section>
              <h2 className={heading}>{lesson.review}</h2>
              {lesson.tips.map(([title, text]) => (
                <div key={title} className="mt-6">
                  <h3 className="text-xl font-semibold">{title}</h3>
                  <p className={body}>{text}</p>
                </div>
              ))}
            </section>
            <section className="rounded-2xl border border-emerald-900/10 bg-emerald-50 p-6 text-emerald-950 sm:p-8">
              <h2 className={heading}>
                {zh
                  ? '想针对自己的回答获得反馈？'
                  : 'Want feedback on your own answer?'}
              </h2>
              <p className="my-4 leading-7">
                {zh
                  ? '免登录练习使用预设示范。登录后，在自由对话中说出你的回答，请 AI 外教追问或改句。AI 对话使用账户额度，访客录音不会转入对话。'
                  : 'The free exercises use written examples. Sign in, start a conversation and give your answer again to get personal feedback. AI conversations use account credits. Your guest recording stays here.'}
              </p>
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href="/login?redirect=/practice"
                  className="inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald-950 px-5 font-semibold text-white"
                >
                  {zh ? '登录练习' : 'Sign in to practice'}
                  <ArrowRight className="size-4" />
                </Link>
                <Link className={underline} href="/pricing">
                  {zh ? '查看额度' : 'See plans'}
                </Link>
              </div>
            </section>
            {kind === 'tutor' && (
              <p className={body}>
                {zh
                  ? '想知道自己能否脱稿讲清楚一个决定？做一次'
                  : 'Ready to explain a decision without notes? Take the '}
                <Link className={underline} href="/tools/english-speaking-test">
                  {zh ? '英语口语测试' : 'English speaking test'}
                </Link>
                {zh
                  ? '，用 45 秒讲清决定和理由。'
                  : ' and give your reason in 45 seconds.'}
              </p>
            )}
            <PracticeFAQ zh={zh} questions={lesson.faq} />
            <nav
              className="flex flex-wrap gap-5"
              aria-label={zh ? '其他练习' : 'More practice'}
            >
              <Link className={underline} href="/ai-speaking-partner">
                {zh ? 'AI 英语语伴' : 'AI speaking partner'}
              </Link>
              {Object.entries(lessons)
                .filter(([key]) => key !== kind)
                .map(([key, getLesson]) => {
                  const { path, label } = getLesson(zh);
                  return (
                    <Link key={key} className={underline} href={path}>
                      {label}
                    </Link>
                  );
                })}
              <Link className={underline} href="/free">
                {zh ? '免费对话练习' : 'Free dialogues'}
              </Link>
            </nav>
          </div>
        </div>
      </Playback>
      <GuideBreadcrumb
        label={lesson.label}
        path={lesson.path}
        locale={locale}
      />
    </main>
  );
}

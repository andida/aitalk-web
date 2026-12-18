import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';

import { StructuredData } from './structured-data';

const dialogues = [
  {
    title: 'Move a dinner reservation',
    zh: '餐厅改订',
    goal: 'Keep the party size but change the day.',
    hint: '保留原来的人数，把晚餐改到周五。',
    question:
      'I have you down for four on Thursday at seven. Is that still right?',
    reply: 'Could we move it to Friday? There will still be four of us.',
    followUp: 'I can do Friday at eight. Would that work?',
    finish: 'Eight is fine. Could you send me an updated confirmation?',
    retry: 'Try again with a table for two and ask for an earlier time.',
    retryZh: '再试一次，这回改成两个人，并问能否早一点。',
  },
  {
    title: 'Check in early',
    zh: '提前入住酒店',
    goal: 'Ask for a favor and have a backup plan.',
    hint: '询问能否提前入住，想好房间还没准备好时怎么办。',
    question: 'Welcome! Check-in starts at three. How can I help?',
    reply: 'I know I’m early, but is there any chance my room is ready?',
    followUp: 'It’ll be another hour. Would you like to wait here?',
    finish:
      'Could I leave my bags here instead? I’ll grab some lunch and come back.',
    retry:
      'Change the plan. Ask where you can take a quiet call while you wait.',
    retryZh: '换个计划，问问等待期间哪里适合安静地打个电话。',
  },
  {
    title: 'Reschedule a work call',
    zh: '调整会议时间',
    goal: 'Explain a conflict and offer two alternatives.',
    hint: '简要说明时间冲突，再给出两个可选时间。',
    question: 'Are you still free for our project call at ten?',
    reply:
      'A client meeting just came up. Could we talk at noon or at three instead?',
    followUp: 'Noon works, but I only have fifteen minutes. Is that enough?',
    finish:
      'Yes, let’s just cover the deadline. I’ll email the rest before the call.',
    retry:
      'This time, ask a colleague in another time zone to confirm the time.',
    retryZh: '这次请另一时区的同事确认一下当地时间。',
  },
];

const heading = 'text-2xl font-semibold tracking-tight sm:text-3xl';
const muted = 'leading-7 text-zinc-600 dark:text-zinc-300';
const action =
  'inline-flex min-h-12 items-center gap-2 rounded-full bg-emerald-800 px-6 font-semibold text-white hover:bg-emerald-900 dark:bg-emerald-300 dark:text-zinc-950 dark:hover:bg-emerald-200';

function Dialogues({ zh }: { zh: boolean }) {
  return (
    <section id="dialogues" className="scroll-mt-24">
      <h2 className={heading}>
        {zh ? '先开口，再看参考回答' : 'Three conversations to try out loud'}
      </h2>
      <p className={'mt-3 ' + muted}>
        {zh
          ? '读第一句，自己用英语接话，再展开示例。读到追问时停一下，试着接第二句。'
          : 'Read the opening line. Say your answer before you reveal the example. Pause at the follow-up and see if you can finish the conversation in your own words.'}
      </p>
      {dialogues.map((d, i) => (
        <article
          key={d.title}
          className="mt-9 border-t border-zinc-300 pt-7 dark:border-white/20"
        >
          <h3 className="text-xl font-semibold">
            <span className="mr-3 font-mono text-emerald-700 dark:text-emerald-300">
              0{i + 1}
            </span>
            {zh ? d.zh : d.title}
          </h3>
          <p className={'my-3 ' + muted}>{zh ? d.hint : d.goal}</p>
          <p
            lang="en"
            className="max-w-xl rounded-2xl rounded-bl-none bg-white p-5 text-lg shadow-sm dark:bg-zinc-800"
          >
            {d.question}
          </p>
          <details className="mt-3">
            <summary className="cursor-pointer py-2 font-semibold text-emerald-800 dark:text-emerald-300">
              {zh ? '查看示例和追问' : 'Show a sample reply and follow-up'}
            </summary>
            <div lang="en" className="space-y-3 py-3 text-lg">
              {[d.reply, d.followUp, d.finish].map((line, index) => (
                <p
                  key={line}
                  className={
                    'max-w-xl rounded-2xl p-5 shadow-sm ' +
                    (index === 1
                      ? 'rounded-bl-none bg-white dark:bg-zinc-800'
                      : 'ml-auto rounded-br-none bg-emerald-100 text-emerald-950')
                  }
                >
                  {line}
                </p>
              ))}
            </div>
            <p className={'mt-2 ' + muted}>{zh ? d.retryZh : d.retry}</p>
          </details>
        </article>
      ))}
    </section>
  );
}

function PartnerTest({ zh }: { zh: boolean }) {
  const tests = zh
    ? [
        [
          '它有没有听懂细节？',
          '试试下面这段周末故事。好的追问会接着聊你买的食材。如果它马上换话题，试着请它针对刚才的回答再问一句。',
        ],
        [
          '纠错能不能直接用？',
          '示例里，时间在上周六，所以 go 要换成 went。先只改这一个词，合上示例，重新讲一遍。然后把地点换成车站，再用一次 went。',
        ],
        [
          '免费额度够练一轮吗？',
          '比较工具时，先查清免费额度按分钟、消息还是对话计算。试着走完回答、追问、改述三个步骤，再看账户还剩多少额度。',
        ],
      ]
    : [
        [
          'Does it listen to the details?',
          'Tell the story below. A useful follow-up picks up on the food you bought. If the tutor changes the subject, ask it to stay with your last answer for one more question.',
        ],
        [
          'Can you use the correction?',
          'In the example, “last Saturday” puts the trip in the past. Change “go” to “went,” look away and tell the story again. Now use “went” in a new sentence about a trip to the station.',
        ],
        [
          'What does free cover?',
          'Check whether each tool counts minutes, messages or conversations. Try an answer, a follow-up and a second attempt, then check your remaining allowance. That tells you how much practice a credit buys.',
        ],
      ];
  return (
    <section id="test" className="scroll-mt-24">
      <h2 className={heading}>
        {zh
          ? '用同一个故事测试不同语伴'
          : 'Try the same story with each partner'}
      </h2>
      <div className="my-7 space-y-4 rounded-2xl bg-emerald-950 p-6 text-lg text-white sm:p-9">
        {[
          [
            zh ? '你的回答' : 'Your first try',
            'Last Saturday I go to the market and bought some tomatoes.',
          ],
          [
            zh ? '示例追问' : 'A useful follow-up',
            'What did you make with the tomatoes?',
          ],
          [
            zh ? '改述并补充细节' : 'Your second try',
            'Last Saturday I went to the market and bought some tomatoes. I made soup for my sister.',
          ],
        ].map(([label, line]) => (
          <p key={label}>
            <span className="mb-1 block text-sm font-medium text-emerald-200">
              {label}
            </span>
            <span lang="en">{line}</span>
          </p>
        ))}
      </div>
      {tests.map(([title, body]) => (
        <div className="mt-7" key={title}>
          <h3 className="mb-2 text-xl font-semibold">{title}</h3>
          <p className={muted}>{body}</p>
        </div>
      ))}
    </section>
  );
}

export async function SpeakingGuide({
  kind,
  locale,
}: {
  kind: 'free' | 'partner';
  locale: string;
}) {
  const zh = locale === 'zh';
  const free = kind === 'free';
  const t = await getTranslations('pages.pricing');
  const plans = t.raw('page.sections.pricing.items') as {
    product_id: string;
    credits: number;
  }[];
  const credits = plans.find(
    (plan) => plan.product_id === 'aitalk-free'
  )?.credits;
  const allowance = zh
    ? `新账号可获得 ${credits} 次 AI 额度。免费额度用完后，可查看 Pro 方案继续练习。`
    : `New accounts get ${credits} AI credits. Once you use your free allowance, you can continue with a Pro plan.`;
  const questions = free
    ? zh
      ? [
          [
            '不注册也能练习吗？',
            '可以。上面三组对话可以反复练习，不采集语音，也不消耗 AI 额度。要获得针对自己回答的反馈，需要登录。',
          ],
          ['AI 练习一直免费吗？', allowance],
          [
            '没有麦克风怎么办？',
            '可以先朗读示例。登录后也可以用文字回答。要练习语音转写，再开启麦克风。',
          ],
        ]
      : [
          [
            'Can I practice without signing up?',
            'Yes. Repeat these three scripted dialogues as often as you like. They don’t record audio or use credits. Sign in for AI feedback on your own answers.',
          ],
          ['Is AI practice free forever?', allowance],
          [
            'Do I need a microphone?',
            'You can read these examples aloud or type replies in AITalk after signing in. Enable your microphone when you want to see a transcript of what you said.',
          ],
        ]
    : zh
      ? [
          [
            '初学者怎么开口？',
            '先说一句自己做过的事，再请语伴一次只问一个短问题。听不懂时，可以说 “Could you say that more slowly?”',
          ],
          [
            'AI 语伴和真人语伴怎么选？',
            '想反复练同一句话时，可以先用 AI。要练习打断、接话和理解不同口音，可以带着练过的故事和真人聊一次。',
          ],
          [
            'AITalk 怎么练？',
            '登录后选择英语和当前水平。需要提示就跟着课程走，想讲自己的故事就选自由对话。练完后查看转写，挑一句重新说。',
          ],
        ]
      : [
          [
            'How can a beginner start?',
            'Say one thing you did today. Ask for one short question at a time. If you miss a word, try “Could you say that more slowly?”',
          ],
          [
            'Should I use AI or find a human partner?',
            'Use AI to rehearse the same sentence several times. Take the story to a person when you want to practice interruptions, turn-taking or listening to different accents.',
          ],
          [
            'How do I practice with AITalk?',
            'Sign in and choose English and your level. Follow a lesson for prompts or pick free talk to tell your own story. Read the transcript and choose one sentence to say again.',
          ],
        ];
  return (
    <main className="bg-[#f7f8f4] px-5 pt-28 pb-20 text-zinc-950 sm:pt-36 dark:bg-zinc-950 dark:text-white">
      <StructuredData
        data={{
          '@type': 'FAQPage',
          inLanguage: locale,
          mainEntity: questions.map(([name, text]) => ({
            '@type': 'Question',
            name,
            acceptedAnswer: { '@type': 'Answer', text },
          })),
        }}
      />
      <div className="mx-auto max-w-3xl space-y-14">
        <header>
          <Link
            href="/"
            className="font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
          >
            {zh ? 'AITalk 英语口语练习' : 'AITalk · English speaking practice'}
          </Link>
          <h1 className="mt-4 text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-6xl">
            {free
              ? zh
                ? '免费 AI 英语口语练习'
                : 'Free AI English speaking practice'
              : zh
                ? '怎样挑选适合自己的免费 AI 英语语伴？'
                : 'How to choose the best free AI English speaking partner'}
          </h1>
          <p className={'my-6 text-lg ' + muted}>
            {free
              ? zh
                ? '不用登录，先试着用英语改订餐桌、办理入住或调整会议时间。想看看 AI 会如何回应你自己的说法？登录后就能和导师对话。'
                : 'Start with a restaurant, hotel or work dialogue below. No sign-in needed for the examples. To hear how a tutor responds to your own words, sign in for an AI conversation.'
              : zh
                ? '挑一个熟悉的话题，讲两遍。对比语伴如何追问、如何纠错，以及免费额度够不够你把话再说一遍。'
                : 'Tell a short story twice. A good partner gives you a reason to keep talking and one specific way to make your second attempt clearer.'}
          </p>
          <a href={free ? '#dialogues' : '#test'} className={action}>
            {free
              ? zh
                ? '开始试练'
                : 'Try the dialogues'
              : zh
                ? '查看测试示例'
                : 'Try the partner test'}{' '}
            <ArrowRight className="size-4" />
          </a>
        </header>
        {free ? <Dialogues zh={zh} /> : <PartnerTest zh={zh} />}
        <section className="rounded-2xl border border-emerald-900/10 bg-emerald-50 p-6 text-emerald-950 sm:p-8">
          <h2 className={heading}>
            {zh ? '和 AITalk 练习对话' : 'Speak with an AITalk tutor'}
          </h2>
          <p className="my-4 leading-7">{allowance}</p>
          <div className="flex flex-wrap items-center gap-5">
            <Link href="/login?redirect=/practice" className={action}>
              {zh ? '登录开始练习' : 'Sign in to practice'}{' '}
              <ArrowRight className="size-4" />
            </Link>
            <Link href="/pricing" className="underline underline-offset-4">
              {zh ? '查看价格' : 'See plans'}
            </Link>
          </div>
        </section>
        <section>
          <h2 className={'mb-4 ' + heading}>
            {zh ? '常见问题' : 'Frequently asked questions'}
          </h2>
          {questions.map(([q, a]) => (
            <details
              key={q}
              className="border-b border-zinc-300 py-4 dark:border-white/20"
            >
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className={'mt-3 ' + muted}>{a}</p>
            </details>
          ))}
        </section>
        <Link
          className="inline-flex items-center gap-2 font-semibold underline underline-offset-4"
          href={free ? '/ai-speaking-partner' : '/free'}
        >
          {free
            ? zh
              ? '选择 AI 英语语伴'
              : 'How to choose an AI speaking partner'
            : zh
              ? '试练三组免费英语对话'
              : 'Try three free English dialogues'}{' '}
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </main>
  );
}

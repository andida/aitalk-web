import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';

import { guestDrills } from './guest-drills';
import { GuestPractice } from './guest-practice';
import { FreeExamples, PartnerComparison } from './guide-examples';
import { PracticeFAQ } from './practice-notes';
import { GuideBreadcrumb } from './structured-data';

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
        {zh
          ? '先开口，再看参考回答'
          : 'Free AI English speaking practice for travel and work'}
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
          : 'How to test an AI speaking partner with a weekend story'}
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
  if (typeof credits !== 'number')
    throw new Error('Missing AITalk free plan credits');
  const allowance = zh
    ? `新账号可获得 ${credits} 次 AI 额度。免费额度用完后，可查看 Pro 方案继续练习。`
    : `New accounts get ${credits} AI credits. Once you use your free allowance, you can continue with a Pro plan.`;
  const questions = free
    ? zh
      ? [
          [
            '不注册也能练习吗？',
            '可以。三组对话可反复练习，不消耗 AI 额度。选择录音时，只能在本页回放。要获得针对自己回答的反馈，需要登录。',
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
            'Yes. Repeat the three dialogues as often as you like. Recording is optional and stays on this page. Guest exercises use no AI credits. Sign in for AI feedback on your own answers.',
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
            'AI 英语语伴可以免费练习吗？',
            '周末、工作和旅行三个场景各有三道预设题，免登录可反复听、录、回放。切换场景或换题会清除录音和草稿。登录后的 AI 对话会根据你说的内容追问，使用账户额度。',
          ],
          [
            '说完一句后怎么接着聊？',
            '抓住对方刚提过的一个细节。如果对方坐火车去海边，问问窗外有什么景色。再用一句话分享类似经历，把话题交还给语伴。',
          ],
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
            'Can I use an AI speaking partner for free?',
            'All nine preset questions are free. Record a reply, play it back and try again. Changing the question or topic clears your recording and notes. Sign in to use account credits for an AI conversation that follows your answers.',
          ],
          [
            'How do I keep an English conversation going?',
            'Pick one detail from the other person’s answer. If they say they took a train to the coast, ask what they could see from the window. Share a similar experience in one sentence and let your AI speaking partner take the next turn. Try the same move with someone you know.',
          ],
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
  const label = free
    ? zh
      ? '免费英语练习'
      : 'Free English practice'
    : zh
      ? 'AI 英语语伴'
      : 'AI speaking partner';
  return (
    <main className="bg-[#f7f8f4] px-5 pt-24 pb-20 text-zinc-950 sm:pt-28 dark:bg-zinc-950 dark:text-white">
      <div className="mx-auto max-w-3xl space-y-12">
        <header>
          <nav
            aria-label={zh ? '面包屑导航' : 'Breadcrumb'}
            className="text-sm"
          >
            <Link
              href="/"
              className="font-semibold text-emerald-800 hover:underline dark:text-emerald-300"
            >
              AITalk
            </Link>{' '}
            <span aria-hidden="true" className="mx-2">
              /
            </span>{' '}
            <span aria-current="page">{label}</span>
          </nav>
          <h1 className="mt-4 text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl">
            {free
              ? zh
                ? '免费 AI 英语口语练习'
                : 'Free AI English speaking practice'
              : zh
                ? 'AI 英语语伴，练习日常英语对话'
                : 'AI speaking partner for English conversation'}
          </h1>
          <p className={'mt-4 text-lg ' + muted}>
            {free
              ? zh
                ? `免费 AI 英语口语练习从三道情景题开始。免登录听示范、录下回答、选句纠错。新账号另有 ${credits} 次 AI 额度，登录后可获得个性化反馈。`
                : `Try free AI English speaking practice with three guided questions. Listen, record and compare replies without signing in. New accounts get ${credits} AI credits for personalized practice.`
              : zh
                ? '选一个场景，聊周末、改会议时间或买火车票。每组 3 道预设题，免登录就能选句、看解析，也可以录音回听。登录后，AI 英语语伴会根据你的回答追问。'
                : 'Start with three free questions about your weekend, work or travel. Pick a reply and get a tip without a microphone or account. Sign in for an AI speaking partner who follows up on your own words.'}
          </p>
          {!free && (
            <a
              href="#try"
              data-pvuv-event="trial_cta"
              data-pvuv-placement="partner"
              className={action + ' mt-3 mr-4'}
            >
              {zh ? '免费试练 3 题' : 'Try 3 questions free'}{' '}
              <ArrowRight size={16} />
            </a>
          )}
          <a
            className="mt-3 mr-4 inline-flex min-h-11 items-center gap-2 font-semibold text-emerald-800 underline underline-offset-4 dark:text-emerald-300"
            href={free ? '#dialogues' : '#test'}
          >
            {free
              ? zh
                ? '查看三组完整对话'
                : 'Read all three dialogues'
              : zh
                ? '查看语伴测试方法'
                : 'See the partner test'}
          </a>

          <div className="mt-4">
            <GuestPractice
              zh={zh}
              turns={guestDrills[kind]}
              topics={
                free
                  ? undefined
                  : {
                      initialLabel: zh ? '周末' : 'Weekend',
                      alternatives: [
                        {
                          label: zh ? '工作' : 'Work',
                          turns: guestDrills.work,
                        },
                        {
                          label: zh ? '旅行' : 'Travel',
                          turns: guestDrills.travel,
                        },
                      ],
                    }
              }
              notes
              title={
                free
                  ? zh
                    ? '日常英语 · 免登录试练'
                    : 'Everyday English · No sign-in'
                  : zh
                    ? '选择场景 · 免登录试练'
                    : 'Choose a topic · No sign-in'
              }
            />
          </div>
        </header>
        {free ? (
          <>
            <Dialogues zh={zh} />
            <FreeExamples zh={zh} />
          </>
        ) : (
          <>
            <section>
              <h2 className={heading}>
                {zh
                  ? '换个话题，自己设计一句追问'
                  : 'AI conversation practice with a speaking partner'}
              </h2>
              <p className={'mt-4 ' + muted}>
                {zh
                  ? '如果周末没有去市场，可以聊一件没按计划进行的小事。先看这条提示，再试着换成自己的经历。登录后，把这段话发给语伴开始对话。'
                  : 'If you stayed home on Saturday, tell a story about a plan that changed. Give the other person enough information to ask about the change. For a longer conversation, sign in and give your AI speaking partner this prompt.'}
              </p>
              <blockquote
                lang="en"
                className="my-5 border-l-4 border-emerald-600 pl-5 text-lg"
              >
                Ask me what I planned to do on Saturday. Wait for my answer. Ask
                about one detail I mention, then let me ask you a question. At
                the end, show me one verb I could improve.
              </blockquote>
              <p className={muted}>
                {zh
                  ? '例如说原本打算骑车，后来因为下雨在家做面包。试着把语伴的问题接回去。如果你想集中练一句话的语法，可以换到下面的外教小课。'
                  : 'Try “I was going to ride my bike, but it poured, so I baked bread.” If the next question is about the rain, answer briefly and turn it around with “What do you like doing on rainy days?” To slow down and work on one sentence, try a short lesson with the tutor.'}
              </p>
              <Link
                href="/ai-english-tutor"
                className="mt-4 inline-block font-semibold underline underline-offset-4"
              >
                {zh ? '试练 AI 英语外教课程' : 'Try an AI English tutor lesson'}
              </Link>
            </section>
            <section>
              <h2 className={heading}>
                {zh
                  ? '怎样让 AI 英语语伴追问你说过的细节？'
                  : 'How do I get an AI English speaking partner to ask better questions?'}
              </h2>
              <p className={'mt-4 ' + muted}>
                {zh
                  ? '把 “I went shopping.” 换成 “I went to the market for tomatoes, but I came home with basil.” 这次让语伴只问你买罗勒的原因。试着接一句 “The seller taught me a pasta recipe.” 然后反问对方平时做什么菜。'
                  : 'Give your AI English speaking partner something to ask about. Instead of “I went shopping,” try “I went to the market for tomatoes, but I came home with basil.” Ask your partner to follow that surprise. If you hear “Why basil?” you can say “The seller taught me a pasta recipe.” Then ask what your partner cooks.'}
              </p>
              <p className={'mt-4 ' + muted}>
                {zh
                  ? '想知道自己能否一次讲清楚这件事？试试'
                  : 'Can you tell the same story in 45 seconds? Take the '}
                <Link
                  className="font-semibold underline underline-offset-4"
                  href="/tools/english-speaking-test"
                >
                  {zh ? '免费英语口语测试' : 'free English speaking test'}
                </Link>
                {zh
                  ? '，检查回答是否切题、具体并且没有超时。'
                  : ' and check whether your answer is direct, specific and on time.'}
              </p>
            </section>
            <PartnerTest zh={zh} />
            <PartnerComparison zh={zh} credits={credits} />
          </>
        )}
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
        {free && (
          <section>
            <h2 className={heading}>
              {zh ? '用自己的回答再练一遍' : 'Practice with your own reply'}
            </h2>
            <p className={muted}>
              {zh
                ? '有些音容易混淆？先做'
                : 'If two words sound alike, try the '}
              <Link
                className="underline underline-offset-4"
                href="/tools/english-pronunciation-test"
              >
                {zh ? '英语发音测试' : 'English pronunciation test'}
              </Link>
              {zh
                ? '。想把回答控制在半分钟以内？用'
                : '. For a 30-second answer, use the '}
              <Link
                className="underline underline-offset-4"
                href="/tools/speaking-time-calculator"
              >
                {zh ? '演讲时长计算器' : 'speaking time calculator'}
              </Link>
              {zh
                ? '估算时长，再录一遍。'
                : ' to check your draft before recording it again.'}
            </p>
          </section>
        )}
        <PracticeFAQ zh={zh} questions={questions} />
        <GuideBreadcrumb
          label={label}
          path={free ? '/free' : '/ai-speaking-partner'}
          locale={locale}
        />
        <Link
          className="inline-flex items-center gap-2 font-semibold underline underline-offset-4"
          href={free ? '/ai-speaking-partner' : '/'}
        >
          {free
            ? zh
              ? '选择 AI 英语语伴'
              : 'How to choose an AI speaking partner'
            : zh
              ? '回到 AITalk 英语口语练习'
              : 'English speaking practice with AI tutors'}{' '}
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </main>
  );
}

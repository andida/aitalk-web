import { Link } from '@/core/i18n/navigation';

const heading =
  'text-2xl font-semibold tracking-tight text-balance sm:text-3xl';
const body = 'mt-3 leading-7 text-zinc-600 dark:text-zinc-300';

export function FreeExamples({ zh }: { zh: boolean }) {
  const phrases = zh
    ? [
        [
          '提出请求',
          'I want another time.',
          'Could we move it to Friday at seven?',
          '第一句让店员知道你想改时间，第二句直接给出新时段。如果对方说七点订满了，问问最早几点有位。',
        ],
        [
          '酒店寄存行李',
          'Can I put my bags?',
          'Could I leave my bags here until three?',
          'Put 通常需要交代放在哪里。用 leave 加地点和取回时间，前台就知道你想暂时寄存行李。再练一句询问在哪里领取。',
        ],
        [
          '拒绝一个时间',
          'I can’t do three.',
          'I’m tied up at three. Would four work for you?',
          '说清冲突，再给一个时间。对方如果四点没空，问问明天上午怎么样。试着只用一个问题把时间定下来。',
        ],
      ]
    : [
        [
          'At the restaurant · Make a specific request',
          'I want another time.',
          'Could we move it to Friday at seven?',
          'The first version leaves the host guessing. The second gives them a slot to check. Try it again with a different day. If the host says seven is full, ask for the earliest available table. Listen for the day, the time and the number of people when you play back your reply.',
        ],
        [
          'At the hotel · Ask to leave your bags',
          'Can I put my bags?',
          'Could I leave my bags here until three?',
          '“Put” usually needs a place. Adding “here” and a pickup time makes the request clear. If you need a bag before check-in, ask where you can collect it. Try saying the question in two parts, with a short pause before “until three”.',
        ],
        [
          'At work · Suggest another time',
          'I can’t do three.',
          'I’m tied up at three. Would four work for you?',
          'The first line is clear, but your colleague still needs to propose a time. Give them an alternative. Imagine they are in another time zone. Say your city or time zone after the hour, then ask them to check the invitation.',
        ],
      ];
  return (
    <section>
      <h2 className={heading}>
        {zh
          ? '免费英语口语练习，怎样把一句话说具体？'
          : 'Free English speaking practice with three everyday requests'}
      </h2>
      <p className={body}>
        {zh
          ? '先自己把短句补完整，再看下面的说法。两句都读一遍，想想听的人还需要问你什么。'
          : 'Read the short version and imagine you are the person hearing it. What would you still need to ask? Answer that question in your second attempt, then compare the two versions below.'}
      </p>
      {phrases.map(([label, short, long, note]) => (
        <div key={label} className="mt-7 border-l-2 border-emerald-600 pl-5">
          <h3 className="font-semibold">{label}</h3>
          <p lang="en" className={body}>
            “{short}”
          </p>
          <p
            lang="en"
            className="mt-1 text-lg font-medium text-emerald-800 dark:text-emerald-300"
          >
            “{long}”
          </p>
          <p className={body}>{note}</p>
        </div>
      ))}
      <h2 className={'mt-12 ' + heading}>
        {zh
          ? '怎样用五分钟做完一轮练习？'
          : 'How can I practice speaking English for free in five minutes?'}
      </h2>
      <ol className={'list-decimal space-y-3 pl-5 ' + body}>
        <li>
          {zh
            ? '第一分钟只听问题。把问题里最重要的词说出来，比如 inside 或 outside。'
            : 'Spend the first minute listening. Catch the one word that tells you what to do. If you hear “inside or outside,” begin by choosing a place.'}
        </li>
        <li>
          {zh
            ? '接下来两分钟练两遍。第一次回答问题，第二次多说一个具体细节。换题前听一遍自己的录音。'
            : 'Take two minutes for two attempts. Give a short answer, play it back, then record a second version with one useful detail. Listen before you move on, because each question starts with a fresh recorder.'}
        </li>
        <li>
          {zh
            ? '最后两分钟把示例合上。换掉日期、地点或时间，再说出你的请求。'
            : 'Close the sample reply and use the last two minutes to change the setting. A table in the shade becomes a seat near the window. Keep the request and change just the part that tells the listener what you need.'}
        </li>
      </ol>
      <a
        href="#try"
        className="mt-5 inline-block font-semibold underline underline-offset-4"
      >
        {zh ? '回到免登录练习' : 'Go back to the free speaking drill'}
      </a>
    </section>
  );
}

export function PartnerComparison({
  zh,
  credits,
}: {
  zh: boolean;
  credits: number;
}) {
  const rows = zh
    ? [
        [
          '追问',
          '请导师只问一个与故事有关的问题，再用同一个故事重练。',
          '朋友可能聊起自己逛市场的经历，试着接话，再把话题带回来。',
        ],
        [
          '纠错',
          '把转写里的 go 换成 went，重说一遍。先检查转写有没有听错。',
          '可以请对方等你讲完，只挑最影响理解的一处表达。',
        ],
        [
          '等待时间',
          '登录后有可用额度就可以开始。响应速度受网络和设备影响。',
          '需要找到愿意练习的人，并约好双方都方便的时间。',
        ],
        [
          '费用',
          `本页试练免费。新账号含 ${credits} 次 AI 额度，持续使用可查看 Pro 价格。`,
          '互助语伴可以约定免费交换学习时间。付费老师和平台可能另行收费。',
        ],
      ]
    : [
        [
          'Follow-up questions',
          'Ask the tutor for one question about your story. Repeat the same scene when you want another attempt.',
          'A friend might tell you about their own market. Practice responding to their experience before you return to yours.',
        ],
        [
          'Corrections',
          'Read the transcript and try the corrected verb in another sentence. Check that the tutor heard your words correctly.',
          'Ask your partner to wait until you finish. Then ask which phrase made them stop and think about your meaning.',
        ],
        [
          'Time to start',
          'You can start after signing in with available credits. Response time depends on your connection and device.',
          'Find someone who wants to exchange languages and agree on a time. Take turns so each person gets speaking time.',
        ],
        [
          'Free access',
          `The guided drill is free. New AITalk accounts include ${credits} AI credits. See pricing for continued practice with Pro.`,
          'A mutual exchange can be free if you both agree. Tutors and exchange platforms may charge separately.',
        ],
      ];
  return (
    <section>
      <h2 className={heading}>
        {zh
          ? '免费 AI 英语语伴和真人语伴怎么选？'
          : 'Which is the best free AI English speaking partner for your routine?'}
      </h2>
      <p className={body}>
        {zh
          ? '下面用同一个故事说明两种练法。例句是为练习编写的，真人交流和 AI 对话都会有不同的回应。'
          : 'Use the market story to decide what you want from a speaking partner. Here is how you might practice it with AITalk and with a person in a language exchange. The example replies are teaching prompts. Your actual conversation will vary.'}
      </p>
      <div className="mt-6 divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white px-5 dark:divide-white/15 dark:border-white/15 dark:bg-zinc-900">
        {rows.map(([label, ai, human]) => (
          <div className="py-5" key={label}>
            <h3 className="text-xl font-semibold">{label}</h3>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 sm:gap-7">
              <p>
                <strong className="mb-1 block text-emerald-800 dark:text-emerald-300">
                  AITalk
                </strong>
                {ai}
              </p>
              <p>
                <strong className="mb-1 block">
                  {zh ? '真人语伴' : 'Language exchange'}
                </strong>
                {human}
              </p>
            </div>
          </div>
        ))}
      </div>
      <h2 className={'mt-12 ' + heading}>
        {zh
          ? '同一个故事，怎样练两种回答？'
          : 'How would you answer two different partners?'}
      </h2>
      <h3 className="mt-6 text-lg font-semibold">
        {zh
          ? '用 AI 语伴练动词'
          : 'With an AI speaking partner, practice one verb'}
      </h3>
      <p className={body}>
        {zh
          ? '请对方扮演一位好奇的朋友，等你讲完再纠正一个过去式。试试下面这句请求。'
          : 'Give the tutor a small job so you can judge the feedback. Try this request before you tell the story.'}
      </p>
      <blockquote
        lang="en"
        className="my-5 border-l-2 border-emerald-600 pl-5 text-lg"
      >
        “Ask me about my weekend. Let me finish, then point out one past-tense
        verb I could improve. Ask me a follow-up about the food.”
      </blockquote>
      <p className={body}>
        {zh
          ? '把 went 放进新的句子，换掉地点和人物。再看自己能不能用 bought、made 把故事讲完。'
          : 'Try “I went to the market with my sister.” On your next turn, change the person or place. Listen for “went,” “bought” and “made.” Can you use all three without pausing to translate each one? Ask for a shorter follow-up if you need more time.'}
      </p>
      <h3 className="mt-6 text-lg font-semibold">
        {zh
          ? '用真人交流练接话'
          : 'With a human partner, practice sharing the floor'}
      </h3>
      <p className={body}>
        {zh
          ? '朋友说 “My dad makes tomato soup too.” 这时先别急着把背好的故事讲完。可以问 “What does he put in it?” 听完后再介绍自己的做法。这一轮只练什么时候把话题交给对方。'
          : 'Suppose your friend says, “My dad makes tomato soup too.” Pause your planned story. Ask “What does he put in it?” Wait for their answer before you describe your recipe. If they mention basil, tell them whether you use it and why. A detail you could never have planned now gives you something to say.'}
      </p>
      <h2 className={'mt-12 ' + heading}>
        {zh
          ? '一轮练习后，怎么判断是否合适？'
          : 'What should you check after your first conversation?'}
      </h2>
      <p className={body}>
        {zh
          ? '记下三个具体结果。对方接住了哪个细节？哪句纠正让你能换个场景再用？下次还能不能在你有空时完成一轮？如果只需要练熟一个句型，先用免登录练习。如果要针对自己的内容获得反馈，再尝试登录对话。'
          : 'Write down one detail the partner remembered, one correction you reused and how long you spent speaking. Try the same story another day without notes. A beginner might value a patient repeat of one question. An advanced speaker might value an interruption that forces them to explain a detail. Choose the partner that gave you the kind of turn you need more often.'}
      </p>
      <Link
        href="/free"
        className="mt-5 inline-block font-semibold underline underline-offset-4"
      >
        {zh
          ? '换成酒店和工作场景再测一次'
          : 'Repeat the test with a hotel or work dialogue'}
      </Link>
    </section>
  );
}

import type { Lesson } from './lesson-content';

export function ieltsLesson(zh: boolean): Lesson {
  return {
    label: zh ? '雅思口语练习' : 'IELTS speaking practice',
    path: '/ielts-speaking-practice',
    title: zh
      ? '雅思口语练习，Part 1 到 Part 3'
      : 'IELTS speaking practice for Parts 1, 2 and 3',
    intro: zh
      ? '围绕同一个主题，先谈日常，再讲故事，最后讨论城市生活。免登录查看话题卡、做笔记和录音。'
      : 'Try free IELTS speaking practice on one topic across all three parts. Talk about your routine, plan a cue card story and discuss how cities change. No sign-in needed.',
    heading: zh
      ? '一张话题卡，三种回答方式'
      : 'How IELTS speaking practice changes across three parts',
    guide: zh
      ? '正式口语考试通常持续 11 到 14 分钟。这里每部分选一道题。第一部分从自己的日常说起，第二部分有一分钟准备时间，可以讲到两分钟。第三部分会从个人经历过渡到社会话题。第一、三部分的计时只是练习建议。'
      : 'In the full IELTS Speaking test, the interview, long turn and discussion together take about 11 to 14 minutes. This set gives you one original prompt per part. Start with an ordinary walk, build a story about a public place and consider who benefits when a city invests in parks. The short clocks for Parts 1 and 3 are practice targets. For Part 2, select Prepare 60s, make notes, then start the two-minute speaking clock when you are ready.',
    examples: zh
      ? '从散步路线聊到城市公园'
      : 'IELTS speaking practice questions and sample answers',
    tasks: [
      {
        label: 'Part 1',
        seconds: 30,
        hint: zh
          ? '日常问答 · 直接回答，再说一个能想象出来的细节。'
          : 'Interview · Give a direct answer and add one detail someone can picture.',
        question: 'Do you enjoy walking around your neighbourhood?',
        sample:
          'Yes, especially just before dinner. I take a slightly longer route home so I can pass the bakery on the corner. There is a little window where you can watch the bakers shape the bread. I usually stop for a minute, even if I have already bought something for dinner.',
        checks: zh
          ? ['我直接回答了是否喜欢。', '我提到一个真实的地点、声音或气味。']
          : [
              'I answered the question directly.',
              'I added a place, a sound or a smell from my own routine.',
            ],
        focus: zh
          ? '第一部分 · 用具体细节代替套话'
          : 'Part 1 · A familiar route',
        coaching: zh
          ? '示范里最容易记住的是面包店的小窗户。即使词汇简单，这个细节也能让人听出说话者为何喜欢散步。如果不喜欢走路，也可以说一段不舒服的经历。'
          : 'The small window gives the examiner a reason to ask another question. You can use everyday vocabulary and still make your route memorable. If you dislike walking, explain what makes one section difficult. A busy crossing or a hill you avoid on hot days works well. Keep your tone conversational and stop once the listener understands your preference.',
        retry: zh
          ? '回答 “Has your usual route changed recently?” 对比以前和现在常走的路。'
          : 'Answer “Has your usual route changed recently?” Say where you used to walk, then explain one change you have made.',
      },
      {
        label: 'Part 2',
        seconds: 120,
        prep: 60,
        hint: zh
          ? '话题卡 · 用 1 分钟准备，接着讲 1 到 2 分钟。准备结束后手动开始回答。'
          : 'Cue card · Prepare for one minute. Then start your reply and speak for one to two minutes.',
        question:
          'Describe a public place where you like to spend time. Say where it is, how you found it, what you do there and why you keep going back.',
        sample:
          'There is a narrow garden behind the old railway station in my town. You can barely see it from the street because the entrance is between a bicycle shop and a wall covered in posters. I found it by accident last spring. My train was delayed and I was looking for a dry place to sit. I followed a man carrying a watering can through the gate and found a row of wooden benches under a glass roof. On that first visit I just sat there checking my phone. Then a woman asked me to hold a paper bag while she picked some beans. We ended up talking about what would grow on my tiny balcony. Now I go back most Saturdays with my daughter. She measures the sunflowers against her shoulder and I help fill the water tanks. What keeps me coming back is how easy it feels to join in. I can spend ten minutes there or a whole afternoon, and there is always a small job I know how to do.',
        checks: zh
          ? [
              '我交代了地点和如何发现它。',
              '我用一个过去的场景连接到现在的习惯。',
              '我解释了为什么愿意再去。',
            ]
          : [
              'I explained where the place is and how I found it.',
              'I moved from a past event to a present routine.',
              'I explained what makes me return.',
            ],
        focus: zh
          ? '第二部分 · 用四个词组织长回答'
          : 'Part 2 · Plan a long turn in four notes',
        coaching: zh
          ? '用笔记框写下 station、delay、beans、daughter。每个词提醒一段经历。前半段讲第一次造访，后半段转到现在。最后用一个理由把两段串起来。'
          : 'Try writing just four words in the notes box. For this example, use “station, delay, beans, daughter.” Each word brings back a scene. The beans explain how a stranger became part of the story. The daughter signals the move from last spring to a present habit. If you finish early, go back to one of those scenes and say what you noticed or how you felt.',
        retry: zh
          ? '把花园换成你熟悉的公共场所。用自己的四个关键词，保留过去与现在的时间变化。'
          : 'Choose a different public place. Keep the shift from past to present and replace all four notes with details you actually remember.',
      },
      {
        label: 'Part 3',
        seconds: 60,
        hint: zh
          ? '观点讨论 · 解释一种影响，再指出一个现实条件。'
          : 'Discussion · Explain an effect and consider a practical limitation.',
        question:
          'Should cities spend more money on small local parks or on one large central park?',
        sample:
          'I would give priority to local parks in areas where few people own cars. A short walk makes a park useful on an ordinary weekday, especially for someone looking after small children. A big central park can offer things that small sites cannot, like a running track or space for a festival. But if the bus only runs once an hour, many families will rarely use it. I would look at travel times and ask residents what they need before deciding where the money should go.',
        checks: zh
          ? ['我讨论了一类居民的需要。', '我解释了什么条件会改变结论。']
          : [
              'I considered the needs of a group of residents.',
              'I explained a condition that could change the decision.',
            ],
        focus: zh
          ? '第三部分 · 让条件影响结论'
          : 'Part 3 · Explain who benefits',
        coaching: zh
          ? '从自己喜欢的公园转到居民的出行时间。示范先说有孩子的家庭，再讨论中央公园的好处。想想如果交通变了，自己的选择是否会改变。'
          : 'Move beyond your own weekend plans. Name a group of people and explain what changes for them. In this answer the bus timetable connects public transport to access. Listen again and check whether you explained that connection. If you only listed advantages, pick one and describe how it affects a family on a Tuesday afternoon.',
        retry: zh
          ? '假设新增了一条免费公交线。它会改变你的建议吗？'
          : 'Imagine the city adds a free shuttle every ten minutes. Explain whether that changes your recommendation.',
      },
    ],
    review: zh
      ? '怎样复盘雅思口语录音'
      : 'Review your IELTS speaking practice recording',
    tips: [
      [
        zh ? '听两遍，每次关注一件事' : 'Separate the story from the sound',
        zh
          ? '第一遍只听思路是否连贯，标出时间跳跃的位置。第二遍关注发音能否听清。例如仔细听 delayed 和 picked 的词尾，再重说完整句。'
          : 'On the first replay, follow the ideas. Can you tell when the speaker moves from a first visit to a regular habit? On the second replay, listen for the ends of words like “delayed” and “picked.” Repeat one sentence at a comfortable pace. It is easier to hear a specific change when the rest of the story stays familiar.',
      ],
      [
        zh ? '练习没准备过的追问' : 'Add an unexpected question',
        zh
          ? '登录后请 AI 语伴扮演采访者，等你说完再问一句，比如公园关闭后社区会失去什么。先回答，再请求一句更清楚的表达。'
          : 'For IELTS speaking practice with AI, sign in and ask your tutor to wait until you finish before asking one question about your story. A useful follow-up might be “What would your neighbourhood lose if the garden closed?” Answer once without notes. Then ask for a clearer way to express just one idea.',
      ],
    ],
    faq: [
      [
        zh
          ? '可以免费练习完整的三个部分吗？'
          : 'Can I do IELTS speaking practice online for free?',
        zh
          ? '三个部分各有一道原创练习，可免登录反复尝试。录音仅在本页回放，换题、重置或退出后清除。'
          : 'Yes. Each part has one free original task you can repeat without an account. Recordings stay in this page and disappear when you switch tasks, reset or leave.',
      ],
      [
        zh
          ? '可以获得雅思模拟分数吗？'
          : 'Does this free IELTS speaking mock exercise give a band score?',
        zh
          ? '这里提供练习计时、自查和示范。勾选数量只记录你检查了哪些内容。AITalk 不出具雅思官方成绩或预测分。'
          : 'This is a rehearsal with examples and a self-check list. The count shows how many points you reviewed. AITalk does not provide an official IELTS band score or a predicted result.',
      ],
      [
        zh
          ? '准备时间结束会自动录音吗？'
          : 'Will recording begin when preparation ends?',
        zh
          ? '不会。看到准备结束后，选择录音或只计时。第一次录音需要浏览器允许使用麦克风。'
          : 'No. Select Record reply when you are ready and grant microphone access if prompted. Timer only lets you practice aloud without enabling the microphone.',
      ],
      [
        zh ? '应该背诵参考答案吗？' : 'Should I memorise the sample answer?',
        zh
          ? '保留有用的句式，换成自己的地点和人物。给自己一个意外追问，看是否仍然能自然回答。'
          : 'Borrow a useful expression and tell your own story. Change the people and the setting. See whether you can answer a surprise question about the place without going back to the script.',
      ],
    ],
    source: [
      'IELTS · Speaking test format',
      'https://ielts.org/take-a-test/test-types/ielts-academic-test/ielts-academic-format-speaking',
    ],
  };
}

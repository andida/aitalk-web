import type { Lesson } from './lesson-content';

export function toeflLesson(zh: boolean): Lesson {
  return {
    label: zh ? '托福口语练习' : 'TOEFL speaking practice',
    path: '/toefl-speaking-practice',
    title: zh
      ? '托福口语练习，跟读与模拟访谈'
      : 'TOEFL speaking practice with a timer',
    intro: zh
      ? '免登录完成三道原创校园题。先听一句话并复述，再试两道 45 秒访谈题。可以只计时，也可以录音回听。'
      : 'Start free TOEFL speaking practice without signing in. Repeat a campus announcement, then answer two interview questions. Use the timer on its own or record a reply and listen back.',
    heading: zh
      ? '如何练习托福口语的两类任务'
      : 'How to use these TOEFL speaking practice tasks',
    guide: zh
      ? 'ETS 的 TOEFL iBT 口语包含 Listen and Repeat 和 Take an Interview。这里选用图书馆场景，一次练一个难点。跟读时先别看原句，访谈时用自己的经历。每次点击录音或只计时才会开始倒计时，听题本身不计时。'
      : 'The current TOEFL iBT Speaking section includes Listen and Repeat and Take an Interview. This short set uses a library visit to practice both. Start with the sentence hidden. Listen once and repeat the same words in the same order. In the interview, switch to your own ideas. A class you took or a small disagreement with a friend is enough material for an answer. The clock starts when you select Record reply or Timer only, so you can listen to the question first.',
    examples: zh
      ? '回听时要找哪些细节'
      : 'Three campus examples for TOEFL speaking practice',
    tasks: [
      {
        label: zh ? '跟读' : 'Repeat',
        seconds: 12,
        repeat: true,
        hint: zh
          ? 'Listen and Repeat · 听一遍，再原样复述。12 秒是本站练习时限，可随时查看原句。'
          : 'Listen and Repeat · Listen once, then repeat exactly. The 12-second limit is for this drill. Reveal the text if audio is unavailable.',
        question:
          'Please return the books to the desk before the library closes.',
        sample:
          'Please return the books to the desk before the library closes.',
        checks: zh
          ? ['我保留了 books 的复数。', '我说清了 to the desk 和 before。']
          : [
              'I kept the plural ending on “books”.',
              'I included “to the desk” and “before”.',
            ],
        focus: zh
          ? '跟读时保留短词'
          : 'Listen and Repeat · Keep the small words',
        coaching: zh
          ? '先记动作、地点、时间三部分。回听时看有没有漏掉 the 或把 books 说成 book。意思相近的同义句适合聊天，复述时尽量保留原词。'
          : 'You may remember the instruction and still lose a word. Listen for three groups of sounds. The first gives the action, the middle gives the destination and the last tells you when to do it. If your recording says “Bring the books back before closing,” you understood the message but changed several words. Check the verb first. Then check the two short words just before “desk.”',
        retry: zh
          ? '新句练习。请朋友读一遍 “The study rooms on the third floor close at six.” 合上文字后复述，核对楼层和时间。'
          : 'Ask a friend to read “The study rooms on the third floor close at six.” Look away, repeat it and check whether you kept both the floor and the time.',
      },
      {
        label: zh ? '访谈一' : 'Interview 1',
        seconds: 45,
        hint: zh
          ? 'Take an Interview · 说出一个地点，再讲一件具体的小事。'
          : 'Take an Interview · Name one place and describe a real moment there.',
        question:
          'Where do you usually study when you have an important assignment, and why?',
        sample:
          'I use a desk near the stairs in our library. At home I keep getting up to do little jobs. Last Friday I went in with a blank page and a deadline that evening. I put my phone in my bag and wrote the first two paragraphs before lunch. The desk is close enough to the entrance that I can hear people coming in, but nobody stops to talk to me. That little bit of background noise helps me settle down.',
        checks: zh
          ? ['第一句回答了地点。', '我用一个具体结果解释了理由。']
          : [
              'I named a place in my first sentence.',
              'I gave a result that explains my preference.',
            ],
        focus: zh
          ? '用一个结果支持理由'
          : 'Take an Interview · Make a preference believable',
        coaching: zh
          ? '只说安静很难让听者想象现场。示范中的两段文字说明了环境对学习的帮助。换成你熟悉的厨房、宿舍或教室，选一个可观察的结果。'
          : '“It is quiet” gives a reason, but it leaves the listener guessing what changed. The two paragraphs in the example give the listener something to picture. Compare your first and last sentences. If they both say that you like the library, use the last few seconds to explain what you got done instead. A shorter answer that finishes the idea can sound more relaxed than a list spoken in a rush.',
        retry: zh
          ? '改成一个学习效率很低的地方，说明一次分心和它造成的后果。'
          : 'Choose a place where studying went badly. Describe the interruption and one thing you did differently the next time.',
      },
      {
        label: zh ? '访谈二' : 'Interview 2',
        seconds: 45,
        hint: zh
          ? 'Take an Interview · 先作选择，再回应一个不同意见。'
          : 'Take an Interview · Choose an option and consider one objection.',
        question:
          'A university can extend library hours or add more group study rooms. Which change would help students more?',
        sample:
          'I would add group rooms. Last term four of us had to rehearse a presentation in a busy hallway because every room was booked. We kept moving out of the way, and we never managed a full run. Longer hours would help people with late shifts, but the main problem for my class was finding space between lectures. Even two small rooms with a simple booking system would let groups practice without disturbing other readers.',
        checks: zh
          ? ['听者能立刻听出我的选择。', '提及另一方案后，我回到了自己的理由。']
          : [
              'My choice was clear from the start.',
              'I returned to my reason after acknowledging the other option.',
            ],
        focus: zh
          ? '讨论两种方案时保持立场清楚'
          : 'Take an Interview · Compare two options',
        coaching: zh
          ? '示范说出了排练地点和遇到的困难，再用晚班学生解释另一方案的价值。最后给出小组自习室的具体用途。听录音时，留意转折后能否听到你的核心理由。'
          : 'The hallway story explains why a room matters. The sentence about students with late shifts grants a reasonable point to the other side. The final sentence connects a practical change to the original problem. On replay, listen for the moment when you switch sides. A brief pause before “but” can help your listener tell which view you support.',
        retry: zh
          ? '现在支持延长开放时间。设想一位晚上下班的学生，描述他一天中的两个具体时刻。'
          : 'Argue for longer hours. Imagine a student who works until seven and describe what an extra hour in the library would change.',
      },
    ],
    review: zh
      ? '如何复盘一轮托福口语练习'
      : 'A second round of TOEFL speaking practice',
    tips: [
      [
        zh ? '只听一次自己的录音' : 'Listen once without reading',
        zh
          ? '写下第一次听不清的位置。如果是词尾，单练包含这个词的短语。访谈题如果听不出立场，先重写开头，再把整段重新讲一遍。'
          : 'Play the recording with your notes covered. Write down the first point where you had to work to understand yourself. For a missing ending, practice the phrase around it twice. For a confusing opinion, simplify the opening sentence and give the whole answer again. Keep the same example so you can hear what the edit changed.',
      ],
      [
        zh ? '用 AI 练一个追问' : 'Try TOEFL speaking practice with AI',
        zh
          ? '登录后，在自由对话中请求一次只问一个校园问题，回答后请它指出一处表意不清的地方。需要计时时回到本页，换一道题独立作答。'
          : 'After signing in, give your AI tutor a narrow job. Try “Interview me about campus facilities. Ask one question, wait for my reply, then tell me which detail needs an example.” Answer the follow-up out loud. Return to the timer and answer a different question without help. This helps you see whether the change carries over to a new topic.',
      ],
    ],
    faq: [
      [
        zh ? '这是完整的托福模考吗？' : 'Is this a full TOEFL speaking test?',
        zh
          ? '这是独立设计的三道练习，覆盖两类任务。题目、跟读时限和重播安排用于日常训练，完整考试要求请看 ETS。'
          : 'This is a short independent practice set covering both task types. The prompts, replay controls and repetition timer are designed for rehearsal. For the full test structure and administration rules, check the ETS guide linked below.',
      ],
      [
        zh ? '如何使用 45 秒？' : 'How should I use the 45 seconds?',
        zh
          ? '第一句直接回答，用中间部分讲经历。快结束时说清经历和问题的关系。可以提前停止，无需为了填满时间重复。'
          : 'Give a direct answer, describe one event and leave enough time to explain why the event matters. Stop when you have made your point. If you run out of time, shorten the background on your next attempt.',
      ],
      [
        zh ? '会给出托福官方分数吗？' : 'Will I get a TOEFL score?',
        zh
          ? '访客练习提供录音回听、示范和自查清单。登录后可以请求语言建议。本站不提供 ETS 官方成绩或预测分。'
          : 'You get a replay, a sample and a self-check list. Signed-in AI feedback can help you revise a sentence. AITalk does not issue an ETS score or predict your test result.',
      ],
      [
        zh
          ? '免登录时录音存在哪里？'
          : 'Can I practice for free without uploading my voice?',
        zh
          ? '本页访客录音只供浏览器本地播放。切换题目、清空或离开后会清除。没有麦克风可以只计时。'
          : 'Yes. Guest recordings stay in this page and clear when you reset, change tasks or leave. You can also use Timer only, speak aloud and compare your answer with the written example.',
      ],
    ],
    source: [
      'ETS · TOEFL iBT Speaking',
      'https://www.ets.org/toefl/test-takers/ibt/about/content/speaking.html',
    ],
  };
}

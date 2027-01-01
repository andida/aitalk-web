import type { Lesson } from './lesson-content';

export function tutorLesson(zh: boolean): Lesson {
  return {
    label: zh ? 'AI 英语外教' : 'AI English tutor',
    path: '/ai-english-tutor',
    title: zh
      ? 'AI 英语外教，三堂情景口语课'
      : 'AI English tutor for speaking practice',
    intro: zh
      ? '先试一堂免登录小课。用英语点单、汇报进度或礼貌表达不同意见。听问题、录下自己的回答，再对照示范。登录后可请 AI 外教根据你的回答纠错。'
      : 'Start with a 20-second café order. Try three free AI English tutor lessons, compare your replies with examples and see what to practice next. No microphone or account needed. Sign in for personal AI feedback.',
    heading: zh
      ? '如何用 AI 英语外教练好一句话'
      : 'How to use an AI English tutor for speaking',
    guide: zh
      ? '先挑一个明天可能遇到的场景。第一遍不要看示范，按自己的习惯回答。回听时想想对方听完知道下一步做什么吗？再对照示范，选一句值得学的表达，把自己的时间、人物或要求替换进去。'
      : 'To use an AI English tutor for speaking practice, choose a situation you might actually face tomorrow. Listen to the other speaker, then give the reply you would use today. Before opening the example, play your recording and ask what the other person would do next. If a barista knows the size of your drink but still has to ask which milk you want, you have found something concrete to work on. Borrow one phrase from the example and record a new reply with your own details.',
    examples: zh
      ? '三组对话，一次改进一个表达'
      : 'Three AI English tutor lessons with sample conversations',
    tasks: [
      {
        label: zh ? '点单' : 'Café',
        seconds: 20,
        hint: zh
          ? '初级 · 点一杯饮料，说明你想换什么。'
          : 'Beginner · Order one drink and ask for a change.',
        question: 'What can I get started for you today?',
        sample:
          'Could I have a small latte with oat milk, please? I’ll have it here.',
        checks: zh
          ? ['我说明了大小和饮料。', '我说清了要换哪种奶。']
          : ['I named a size and a drink.', 'I made the change clear.'],
        focus: zh
          ? '初级 · 一次把订单说清楚'
          : 'Beginner · Get your order right',
        coaching: zh
          ? '如果你只说 “A coffee, please”，对方还需要确认细节。把大小放在饮料前面，再用 with 加要求。接着练习回答店员的追问。'
          : 'Imagine the barista replies, “We have run out of oat milk. Is soy okay?” You could answer, “Soy is fine, thanks. How much extra is it?” The short reply confirms the change and asks for the missing information. In your first recording, listen for the order of the words. Place the size before the drink and use “with” for the extra detail. A small pause after “latte” gives you time to finish.',
        retry: zh
          ? '再来一次。换成外带冰茶，不加糖。如果没听清价格，请对方再说一遍。'
          : 'Order an iced tea to go and ask for it without sugar. If you miss the price, try “Sorry, could you say the total again?”',
      },
      {
        label: zh ? '工作' : 'Work',
        seconds: 40,
        hint: zh
          ? '中级 · 汇报你做完了什么，再给出一个时间。'
          : 'Intermediate · Tell a teammate what is ready and what happens next.',
        question:
          'Can I send the new price list to the sales team this morning?',
        sample:
          'The prices are ready, but I’m still checking two delivery dates. Could you wait until eleven? I’ll send you the final file as soon as I hear back from the warehouse. If they haven’t called by then, I’ll send the prices separately so you can still start the meeting.',
        checks: zh
          ? ['同事听得出文件能否发送。', '我给出了时间和备用方案。']
          : [
              'My colleague can tell whether to send the file.',
              'I gave a time and a backup plan.',
            ],
        focus: zh
          ? '中级 · 让同事知道下一步'
          : 'Intermediate · Give an update people can act on',
        coaching: zh
          ? '“I will finish soon” 没告诉对方几点能发。加上 eleven 和备用方案。若同事说会议十点就开始，可以追问他最先需要哪一页。'
          : 'A teammate who hears “I will finish soon” still has to decide whether to wait. A time and a backup plan remove that uncertainty. Suppose the teammate says, “The meeting has moved to ten.” A useful response is “Which page do you need first? I can send the figures now.” Play your first answer again. Count how long it takes to get to the decision. Try moving it into the opening sentence.',
        retry: zh
          ? '把价格表换成演示文稿。说清楚谁还没审核，以及你能先分享哪一部分。'
          : 'Change the file to a presentation that needs approval. Explain who is reviewing it and which slides your teammate can share in the meantime.',
      },
      {
        label: zh ? '讨论' : 'Debate',
        seconds: 60,
        hint: zh
          ? '进阶 · 承认对方的目标，再提出一个可验证的替代方案。'
          : 'Advanced · Acknowledge a goal, then offer a way to test an alternative.',
        question:
          'I think everyone should work in the office five days a week. Would that make our team more effective?',
        sample:
          'I can see why you want more time together. When we launched the last project, an hour at the same whiteboard saved us days of messages. My concern is that the people who need quiet time to write may lose that advantage in a busy office. Could we try two shared days for a month and use those for planning? Then we could compare how quickly we resolve open questions and ask the team how much uninterrupted work they manage to finish.',
        checks: zh
          ? [
              '我复述了对方在意的目标。',
              '我解释了一个顾虑。',
              '我提出了评估方案的方法。',
            ]
          : [
              'I acknowledged the other speaker’s goal.',
              'I explained one reservation.',
              'I suggested how to evaluate the idea.',
            ],
        focus: zh
          ? '进阶 · 礼貌表达不同意见'
          : 'Advanced · Disagree without closing the conversation',
        coaching: zh
          ? '用最近一次共同经历表示理解，再说出自己的顾虑。对方若说新人需要更多帮助，可以建议安排固定交流时间。用一句问题邀请对方一起完善方案。'
          : 'The whiteboard example shows that you understand the problem. “My concern is” gives the listener a moment to prepare for a different view. Now imagine a colleague replies, “But our new hires need help every day.” You might ask, “Would a daily drop-in session cover that?” Listen for the stress on “daily.” A change in stress can shift the discussion from where people sit to when help is available.',
        retry: zh
          ? '交换立场，支持每天到办公室。保留一个对方可能认同的理由，并以开放式问题结尾。'
          : 'Take the opposite position. Keep one point your colleague would agree with, then finish with a question that invites them to improve your proposal.',
      },
    ],
    review: zh
      ? '让 AI 英语外教给你具体反馈'
      : 'Ask your AI English tutor for useful feedback',
    tips: [
      [
        zh
          ? '用一句话练习纠错'
          : 'A spoken English correction you can try aloud',
        zh
          ? '你说 “I want to change my coffee.” 店员可能以为你要换整杯咖啡。如果只想换奶，试着说 “Could I have oat milk instead of regular milk?” 用 instead of 说清要换掉的东西。再换成一条工作请求，例如 “Could we meet at ten instead of nine?” 最后关掉示范，试着把周五的会议改到周一。'
          : 'Suppose you say “I want to change my coffee.” The barista might start making a new drink. If you only want a different milk, try “Could I have oat milk instead of regular milk?” The words “instead of” tell the listener exactly what to replace. Now move the phrase to work. Say “Could we meet at ten instead of nine?” Close the example and try moving a Friday meeting to Monday. If you can make that request without reading, you have learned a pattern you can reuse.',
      ],
      [
        zh ? '一轮只改一个问题' : 'Ask for a single correction',
        zh
          ? '登录后在自由对话中告诉外教，先让你说完，再指出最影响理解的一处问题。把修改后的句子带到另一个场景里，检查你能否独立用出来。'
          : 'After signing in, start a conversation with “Act as a colleague who needs my report. Wait for me to finish, then show me one change that would make the deadline clearer.” If the tutor rewrites the whole reply, ask which word made the biggest difference. Use that word in a new sentence before reading the explanation again.',
      ],
      [
        zh ? '第二天换个条件重练' : 'Return with one detail changed',
        zh
          ? '第一天练点单，第二天试着改掉已经说出口的订单。用同一个句型说两个不同请求。最后合上示范，看看你能否从容应对一个意外问题。'
          : 'Use a second day to practice a small surprise. Yesterday the café had your favourite drink. Today the machine is broken. Ask what else is available and decide whether to stay. A good sign of progress is being able to keep talking when the line you rehearsed no longer fits.',
      ],
    ],
    faq: [
      [
        zh
          ? '怎样用 AI 英语外教练口语纠错？'
          : 'Can an AI English tutor correct my spoken English?',
        zh
          ? '访客可以对照示范自查。需要针对你自己的说法纠错时，登录后说一次原句，请外教在保留原意的前提下只修改一处。核对转写里的时间、数字和名字后，再把改好的句子说一遍。'
          : 'Start with the guest lesson to compare your reply with a model. For a correction of your exact words, sign in and ask your AI English tutor to keep your meaning and change just one phrase. Check the transcript for names, numbers and times before repeating the revised sentence.',
      ],
      [
        zh
          ? '免登录的 AI 英语外教小课可以免费使用吗？'
          : 'Can I try an AI English tutor for free?',
        zh
          ? '可以反复听题、录音和回听，查看示范和自查清单。访客练习使用预设问题，不消耗账户额度。个性化 AI 回复需要登录并使用额度。'
          : 'Yes. All three guided lessons include a prompt, recording controls, examples and a checklist. These preset exercises use no credits. Personalized replies from your AI English tutor require sign-in and use your account allowance.',
      ],
      [
        zh
          ? '初学者可以怎么开始？'
          : 'How can a beginner use an AI English speaking tutor?',
        zh
          ? '从点单开始。先只说大小和饮料，再加一个要求。登录后请外教每次问一个简单问题，并等你回答。'
          : 'Begin with the café. Say the size and the drink in one breath. Add a request once that feels comfortable. For a signed-in lesson, ask your tutor to use short questions and wait for each answer.',
      ],
      [
        zh
          ? '外教课程和语伴对话怎么选？'
          : 'Should I choose a tutor or a speaking partner?',
        zh
          ? '明确知道想练什么，就先用外教小课。想练自然接话和追问，就到语伴页用周末故事开始。'
          : 'Choose a lesson when you have a specific goal such as making a request more polite. Choose a speaking partner when you want to follow the other person’s story, react to a detail and ask a question of your own.',
      ],
      [
        zh ? '会保存我的录音吗？' : 'What happens to my guest recording?',
        zh
          ? '录音仅在本页临时回放，换题、重置或离开后清除。也可以使用只计时模式，无需麦克风。'
          : 'Your guest recording is temporary and plays back on this page. Resetting, changing tasks or leaving clears it. Use Timer only if you want to rehearse aloud without microphone access.',
      ],
    ],
  };
}

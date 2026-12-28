import type { ComparisonSlug, ToolSlug } from '../lib/resource-links';
import type { Pair, scenes } from './scenarios';

export type Guide = {
  brand: string;
  url: string;
  scene: keyof typeof scenes;
  related: ToolSlug;
  theme: Pair;
  focus: Pair;
  official: Pair;
  trade: Pair;
  experiment: Pair;
  question: Pair;
  answer: Pair;
};
export const roundup = 'best-ai-english-speaking-apps';
export const guides: Record<Exclude<ComparisonSlug, typeof roundup>, Guide> = {
  'speak-vs-aitalk': {
    brand: 'Speak',
    url: 'https://www.speak.com/',
    scene: 'booking',
    related: 'english-speaking-test',
    theme: ['Guided Lessons or Free Talk?', '课程还是自由对话'],
    focus: ['changing a restaurant reservation', '更改餐厅订位'],
    official: [
      'Speak describes a sequence of learning useful phrases, practicing them aloud and applying them in conversation. Its curriculum gives you a starting phrase when an empty conversation feels intimidating.',
      'Speak 把学习分成接触常用表达、开口练习、在实际对话中应用几个步骤。面对空白话题不知道如何开始时，课程可以先给你一个能用的表达。',
    ],
    trade: [
      'If the first few words are the hardest part, follow a Speak lesson and borrow its opening. If you already know the request but freeze when the host offers a different time, give AITalk a constraint and rehearse the unexpected reply in free talk.',
      '如果难在第一句话，可以跟着 Speak 课程练开场。若你已经会提出请求，却在店员另给时间时卡住，适合在 AITalk 自由对话里限定条件，专门练习计划被打乱后的应答。',
    ],
    experiment: [
      'Keep the party size and date constant. Use a lesson phrase for one attempt and your own wording for the next. Ask the host to reject the first proposal. Count how many turns it takes to agree on a time you can actually make.',
      '人数和日期不变。第一遍用课程里的句型，下一遍换成自己的话。让店员拒绝第一个提议，记录要说几轮才能订到真正合适的时间。',
    ],
    question: [
      'Can I take a phrase from Speak into free conversation?',
      '能把在 Speak 学的表达放进自由对话吗？',
    ],
    answer: [
      'Try the frame “Would it be possible to…?” with three endings of your own. Change the seating, the date and the number of guests. You have learned the frame when you can keep it while the details move.',
      '可以用 Would it be possible to…? 自己接三个不同的结尾，分别调整座位、日期和人数。细节变化时仍能用好句型，才说明能灵活使用。',
    ],
  },
  'elsa-speak-alternative': {
    brand: 'ELSA Speak',
    url: 'https://elsaspeak.com/en/',
    scene: 'numbers',
    related: 'english-pronunciation-test',
    theme: ['Practice Clear Speech', '练清数字和重音'],
    focus: ['saying easily confused numbers clearly', '说清容易听混的数字'],
    official: [
      'ELSA Speak emphasizes immediate feedback on spoken English and practice in realistic situations. Its voice feedback is worth exploring if you want coaching on how a word sounds when you say it.',
      'ELSA Speak 主打英语口语即时反馈与情景练习。如果你在意的是自己说出一个词时听起来怎么样，可以先体验它的语音反馈。',
    ],
    trade: [
      'Choose ELSA for a session focused on delivery. Try AITalk when the real task is correcting a misunderstanding without losing the thread. The free recording here lets you hear your own contrast. It does not measure the position of your tongue or produce a phoneme score.',
      '如果今天只想练发音表现，可以先试 ELSA。若你希望在对话里自然纠正误会，再试 AITalk。这里的免费录音可以回听重音对比，不测舌位，也不给音素分数。',
    ],
    experiment: [
      'Record an order for fifteen copies, then another for fifty. Leave the clips unlabeled when you play them to a friend. Ask them to write down the quantity before showing the script. A correct order is a more useful test here than a perfect imitation of an accent.',
      '分别录下订十五份和五十份的请求。让朋友在看不到原文时写下数量，再核对答案。这个任务最有用的指标是订单有没有听对。',
    ],
    question: [
      'Why do I still mix up fifteen and fifty in a sentence?',
      '为什么单词会读，放进句子还是容易听混？',
    ],
    answer: [
      'At normal speed the last sound can disappear before the next word. Practice the two numbers alone, add “copies”, then repeat the full order. If the line is still unclear, add a second way to confirm the quantity.',
      '语速加快时，尾音可能被后面的词盖住。先读两个数字，再加 copies，最后读完整订单。如果仍然容易误会，就补充另一种方式确认数量。',
    ],
  },
  'talkpal-alternative': {
    brand: 'Talkpal',
    url: 'https://talkpal.ai/',
    scene: 'interview',
    related: 'english-speaking-test',
    theme: ['Rehearse Job Interviews', '模拟英语面试'],
    focus: ['answering a follow-up in a job interview', '回答面试追问'],
    official: [
      'Talkpal offers AI conversations in multiple languages and a choice of practice modes, including roleplay. Exploring different roles can help you discover which situations still make you hesitate.',
      'Talkpal 提供多语种 AI 对话和包括角色扮演在内的多种练习模式。尝试不同角色，有助于找到自己仍会迟疑的情境。',
    ],
    trade: [
      'Use Talkpal when you want to sample several roles before settling on one. AITalk is a practical option for repeating a single interview answer and reviewing the wording in the transcript after a signed-in session.',
      '想在确定目标前试几种角色，可以先用 Talkpal。想反复打磨同一段面试回答，可以试试 AITalk，登录完成对话后再看转写，逐句检查措辞。',
    ],
    experiment: [
      'Tell the same story to both interviewers. Ask one to interrupt with “What changed?” halfway through. Notice whether you restart the whole answer or can jump straight to the result. Keep the version that helps you recover with fewer filler words.',
      '向两位面试官讲同一个故事。请其中一位在中间追问结果发生了什么变化。留意自己会从头重讲还是能直接说结果，保留让你减少填充词的练法。',
    ],
    question: [
      'How can I avoid memorizing interview answers?',
      '怎么避免面试时像在背稿？',
    ],
    answer: [
      'Write only three nouns for your situation, action and result. Use them once in chronological order. Start a second version with the result and explain the decision afterward. This makes the same evidence usable in more than one question.',
      '只记三个名词，分别提醒背景、行动和结果。第一遍顺着时间线讲，第二遍先给结果，再解释选择。同一个例子就能应对不同问法。',
    ],
  },
  'duolingo-alternative': {
    brand: 'Duolingo',
    url: 'https://www.duolingo.com/help/what-is-a-streak',
    scene: 'lunch',
    related: 'english-vocabulary-test',
    theme: ['Speak in Full Sentences', '从打卡到开口'],
    focus: [
      'turning daily vocabulary into a lunch conversation',
      '把每天学的词用进午餐闲聊',
    ],
    official: [
      'Duolingo tracks consecutive days of completed lessons with a streak. That visible routine can help when your biggest difficulty is remembering to study at all.',
      '多邻国通过连续完成课程的天数记录学习习惯。如果最大的难题是经常忘记学习，这种看得见的连续记录很有帮助。',
    ],
    trade: [
      'Keep the Duolingo routine if it gets you back every day. Add AITalk when you recognize a word in a lesson but cannot retrieve it quickly over lunch. Begin with something you really ate so you can focus on the sentence instead of inventing a story.',
      '如果多邻国打卡能帮助你每天回到课堂，可以继续。若看到生词会选，午饭聊天时却想不起来，就把 AITalk 加进日常安排。先说真实吃过的东西，精力可以留给表达。',
    ],
    experiment: [
      'Pick three food words from a recent lesson. Close the lesson, wait ten minutes and use all three in a voice note. The following day try the same task without checking the list. Mark the words you recalled before looking at any clues.',
      '从最近一课选三个食物词，关掉课程，十分钟后用它们录一段话。第二天不看清单再做一次，标出在看到提示之前就能想起的词。',
    ],
    question: [
      'Do I have to give up my Duolingo streak?',
      '需要放弃多邻国的连续打卡吗？',
    ],
    answer: [
      'Keep it if it helps. Finish a short lesson, choose one useful verb and ask a question with it out loud. Answer the same question about yourself. That small addition turns a recognition habit into a retrieval habit.',
      '如果打卡有效就保留。完成一课，挑一个有用的动词，大声用它提问，然后说自己的答案。这样能在辨认之外增加主动回忆。',
    ],
  },
  'praktika-alternative': {
    brand: 'Praktika',
    url: 'https://praktika.ai/',
    scene: 'hotel',
    related: 'english-shadowing-practice',
    theme: ['Hotel English Practice', '酒店英语实练'],
    focus: ['handling an unexpected hotel problem', '解决酒店临时状况'],
    official: [
      'Praktika presents AI tutors, personalized study plans and suggestions during conversation. It also highlights native-language guidance for people who are just starting to speak.',
      'Praktika 提供 AI 导师、个性化学习计划和对话中的提示，也强调初学者可以得到母语引导。',
    ],
    trade: [
      'Start with Praktika if a suggested phrase helps you stay in the conversation. Try the AITalk hotel rehearsal when you want to measure how much you can say before looking at an example. A second attempt with fewer cues is a useful step toward independence.',
      '如果看到推荐短语就能继续对话，可以先试 Praktika。想知道不看示范能说多少，可以做 AITalk 的酒店练习。第二次减少提示，逐步提高独立表达能力。',
    ],
    experiment: [
      'Set a rule for the hotel receptionist. They cannot move you until tomorrow. Give yourself one hint on the first attempt and none on the second. Check whether you can still ask for a concrete solution for tonight.',
      '规定前台明天才有空房。第一遍可以看一个提示，第二遍完全不看，检验自己能否仍为今晚提出具体的解决办法。',
    ],
    question: [
      'How can I use fewer hints without going silent?',
      '减少提示以后说不下去怎么办？',
    ],
    answer: [
      'Prepare a short repair phrase such as “Let me try that again.” Use it to buy a moment, then describe what happened in simple words. A clear description gives the receptionist a chance to help even if you forget the exact noun.',
      '可以先练一句 Let me try that again. 给自己留出思考时间，再用简单的词描述发生了什么。即使忘了具体名词，前台也有机会理解问题。',
    ],
  },
  'loora-alternative': {
    brand: 'Loora',
    url: 'https://www.loora.com/',
    scene: 'meeting',
    related: 'speaking-time-calculator',
    theme: ['Give a Work Update', '练习工作汇报'],
    focus: ['giving a concise project update', '做简短的项目汇报'],
    official: [
      'Loora focuses on personalized spoken English conversations with an AI tutor and feedback. An open conversation is useful if you already know which parts of your working day you want to discuss.',
      'Loora 侧重与 AI 导师进行个性化英语对话并获取反馈。如果你很清楚工作中哪些场景需要练习，可以从开放式对话入手。',
    ],
    trade: [
      'Try Loora for a running conversation about your day. Consider AITalk if you would like to alternate between a guided lesson and a short rehearsal of the one sentence that keeps getting misunderstood at work.',
      '想持续聊工作日常，可以体验 Loora。如果你希望在引导课程和短时复练之间切换，重点修改工作中总被误解的一句话，可以试试 AITalk。',
    ],
    experiment: [
      'Give a thirty-second update without company names or private figures. Ask your listener to repeat the deadline and the remaining obstacle. If they can repeat only one, put the missing point in a separate sentence on your next try.',
      '用三十秒汇报，不说公司名和内部数据。请听者复述截止时间和剩余障碍。如果只能复述一点，下一次把漏掉的信息独立成句。',
    ],
    question: [
      'How do I make an update shorter without losing the point?',
      '怎么缩短汇报又不漏掉重点？',
    ],
    answer: [
      'Put the status in the first sentence. Use the next one for a blocker and end with an action. Record both the original and the shorter version and listen for the person responsible for the next step.',
      '第一句先说进度，下一句说阻碍，最后给行动。分别录下原版和精简版，听听下一步由谁负责是否足够清楚。',
    ],
  },
  'chatgpt-vs-aitalk': {
    brand: 'ChatGPT',
    url: 'https://help.openai.com/en/articles/8400625-voice-mode-faq',
    scene: 'debate',
    related: 'english-speaking-test',
    theme: ['English Voice Practice', '英语语音练习'],
    focus: ['defending an opinion in English', '用英语解释观点'],
    official: [
      'ChatGPT Voice supports spoken conversations. You can define a topic, assign the other speaker a role and ask for a particular style of feedback in the same prompt.',
      'ChatGPT 语音支持口头对话。可以在同一条提示中指定话题、分配角色并说明需要怎样的反馈。',
    ],
    trade: [
      'Try ChatGPT if you like designing an unusual discussion yourself. AITalk offers an English learning routine with lesson prompts and free talk. Choose it when you would rather spend the first few minutes speaking than writing instructions for a conversation.',
      '喜欢自己设计小众话题，可以试 ChatGPT。AITalk 提供课程提示和自由对话。如果想把开头几分钟留给说英语，直接进入一轮有引导的练习会更省事。',
    ],
    experiment: [
      'Use this instruction in both voice sessions. “Ask me one question about a public library. Challenge one assumption, wait for my answer, then suggest a clearer sentence.” Compare how easy it is to respond to the objection without reading a script.',
      '两边都要求对方问一个公共图书馆的问题，质疑其中一个假设，等你回答，再建议一句更清楚的说法。比较面对反驳时能否脱稿回应。',
    ],
    question: [
      'What makes a voice prompt useful for speaking practice?',
      '怎样写语音提示才能真的练到口语？',
    ],
    answer: [
      'Give the tutor a stopping rule. Ask for one question at a time and feedback only after you finish your reason. If the reply runs too long, ask for a shorter follow-up and keep control of your speaking time.',
      '给导师设置停下来的时机。一次只问一个问题，等你说完理由再反馈。对方回复过长时，请它缩短追问，把时间留给自己开口。',
    ],
  },

  'babbel-alternative': {
    brand: 'Babbel',
    url: 'https://support.babbel.com/hc/en-gb/articles/19188554247186-Guided-Conversations',
    scene: 'coffee',
    related: 'english-listening-test',
    theme: ['Order with Confidence', '咖啡店点单'],
    focus: ['changing a coffee order', '临时更换饮品'],
    official: [
      'Babbel describes Guided Conversations as a way to work through everyday exchanges at your own pace. A guided exchange is useful when you need to see how a polite request fits into a complete conversation.',
      'Babbel 的 Guided Conversations 可让你按自己的节奏练习日常对话。如果还不知道一句礼貌请求在完整对话里该放在哪里，可以先借助引导走一遍。',
    ],
    trade: [
      'Choose the guided route if you still need an opening line. Try AITalk when you know the order by heart and need to improvise after the barista changes a detail.',
      '如果第一句话还说不出来，先试引导对话。已经熟悉点单句型，却在店员临时改变条件时卡住，可以用 AITalk 加练。',
    ],
    experiment: [
      'Cross the original drink off your order. Ask for a replacement, keep the same size and confirm whether you want it hot. Check whether the barista could make it without asking another question.',
      '划掉原来的饮料，换一款，保留原来的杯型，并说明冷热。检查店员能否不再追问就直接制作。',
    ],
    question: [
      'How can I move beyond “I would like”?',
      '怎样摆脱只会说 I would like 的状态？',
    ],
    answer: [
      'Make two small changes to an existing order. Try “Could you make that a large?” and “Can I get that without syrup?” Say what “that” refers to before using either line.',
      '先说清要点什么，再用 Could you make that a large? 换大杯，用 Can I get that without syrup? 去掉糖浆。先让店员听明白 that 指的是什么。',
    ],
  },
  'busuu-alternative': {
    brand: 'Busuu',
    url: 'https://www.busuu.com/en',
    scene: 'feedback',
    related: 'english-grammar-test',
    theme: ['Get Better Feedback', '如何获取反馈'],
    focus: ['asking for a useful correction', '请求有用的纠错'],
    official: [
      'Busuu combines language courses with a community where fluent speakers can give feedback on exercises. A reader can tell you how a sentence actually comes across, especially when you are unsure about tone.',
      'Busuu 将语言课程和社区结合，熟练使用者可以为练习提供反馈。拿不准语气时，真实读者能告诉你句子听起来给人什么感觉。',
    ],
    trade: [
      'Keep community review for questions about politeness. Use AITalk to rehearse a clear request first, then bring one sentence and a specific question to a reviewer.',
      '判断是否礼貌可以请社区成员把关。先用 AITalk 练清楚请求，再带着具体句子和问题去请教。',
    ],
    experiment: [
      'Read a three-line introduction. Ask which sentence a reader would cut. Rewrite just that line, read both versions aloud and compare how quickly you reach your main point.',
      '读一段三句的自我介绍，询问读者愿意删哪句。只改这一句，朗读两个版本，比较哪个更快进入重点。',
    ],
    question: [
      'What should I ask after a correction?',
      '收到纠错后应该追问什么？',
    ],
    answer: [
      'Ask whether the original was unclear or simply more formal than expected. A grammar fix could apply everywhere, while the choice between “send” and “could you send” depends on the relationship.',
      '问清原句是意思不清还是过于正式。语法错误可能在各种场合都要改，send 和 could you send 的选择则与双方关系有关。',
    ],
  },
  'pimsleur-alternative': {
    brand: 'Pimsleur',
    url: 'https://www.pimsleur.com/',
    scene: 'station',
    related: 'english-listening-test',
    theme: ['Listen and Respond', '边听边回答'],
    focus: ['confirming a train connection', '确认火车换乘'],
    official: [
      'Pimsleur emphasizes audio lessons in which you listen and respond aloud. The format gives you a predictable sequence to follow while your eyes are busy elsewhere.',
      'Pimsleur 强调听录音再开口回答的音频课程。练习步骤明确，不方便看屏幕时也容易跟上。',
    ],
    trade: [
      'Choose an audio course for a routine with little screen time. Try AITalk at a desk when you want to pause, replay your own question and invent a new route.',
      '想少看屏幕并形成固定习惯，可选音频课程。想暂停、回听自己的提问、临时更换路线时，可坐下来试试 AITalk。',
    ],
    experiment: [
      'Hide the transcript, listen to the change of route and repeat only the station name. Now build a fresh question about timing. Separate remembering a detail from using it in a reply.',
      '遮住原文，听路线变更，只重复换乘站名，然后重新组织一句询问时间的话。分别检查能否记住细节和能否用它作答。',
    ],
    question: ['What if I miss the station name?', '没听清站名怎么办？'],
    answer: [
      'Practice a repair before replaying the audio. Say “Could you spell the station name?” or “Did you say York?” Leave space for the answer, then ask about the platform.',
      '重播前先练补救。说 Could you spell the station name? 或 Did you say York? 留出回答的时间，再问站台。',
    ],
  },
  'hellotalk-alternative': {
    brand: 'HelloTalk',
    url: 'https://www.hellotalk.com/',
    scene: 'exchange',
    related: 'english-speaking-test',
    theme: ['Before a Language Exchange', '语伴交流准备'],
    focus: ['meeting a language partner', '初次认识语伴'],
    official: [
      'HelloTalk connects people for language exchange with native speakers. A partner can share local expressions and personal experiences, and the exchange works best when both people get time to learn.',
      'HelloTalk 帮助用户和母语者进行语言交换。语伴可以分享当地说法和个人经历，双方都留出学习时间时交流更有收获。',
    ],
    trade: [
      'Choose a human partner for cultural questions and friendship. AITalk can help you prepare a short introduction when nobody is available or you feel nervous starting a call.',
      '想了解文化、结识朋友，真人语伴更合适。没人在线或打电话容易紧张时，可以用 AITalk 提前准备简短的开场。',
    ],
    experiment: [
      'Offer a time split, ask what the other person wants and agree on one correction rule. Try again with half the available time. Listen for whether you leave a genuine opening for your partner.',
      '提出时间分配，询问对方目标，商量一条纠错规则。把可用时间减半再来一次，听听自己是否给语伴留了真正的发言机会。',
    ],
    question: [
      'Can I prepare without sharing personal details?',
      '不透露个人信息也可以练习吗？',
    ],
    answer: [
      'Introduce a hobby or a language goal. Replace your employer, address and schedule with fictional details. Practice politely declining a question and offering a different topic.',
      '介绍爱好或语言目标。单位、地址和日程可换成虚构信息。练习礼貌地婉拒一个问题，并主动提出另一个话题。',
    ],
  },
  'cambly-alternative': {
    brand: 'Cambly',
    url: 'https://www.cambly.com/',
    scene: 'lesson',
    related: 'speaking-time-calculator',
    theme: ['Prepare for a Live Lesson', '外教课前准备'],
    focus: ['setting a tutoring goal', '说明外教课目标'],
    official: [
      'Cambly offers live English lessons with tutors. A teacher can ask why a phrase felt difficult, hear an unexpected hesitation and adapt the lesson around it.',
      'Cambly 提供真人外教英语课。老师能询问某个短语为什么难，发现意料之外的停顿，据此调整课程。',
    ],
    trade: [
      'Use live teaching if you need a diagnosis or accountability. Use AITalk for repeated attempts before a lesson so your teacher can spend more time on the exact transition that troubles you.',
      '需要老师诊断或督促时，可选真人课。课前在 AITalk 反复试说，让老师把时间集中在最困扰你的衔接处。',
    ],
    experiment: [
      'Give a twenty-second briefing to a tutor. Name the situation, demonstrate the sentence where you freeze and ask for a second attempt after feedback. Time how long the briefing takes.',
      '用二十秒说明场景，示范容易卡住的一句，并请求反馈后再试一次。计时检查自己是否把目标说得足够简洁。',
    ],
    question: [
      'What should I take to a live lesson?',
      '带什么去上真人课更有效？',
    ],
    answer: [
      'Bring an example of a line that worked in rehearsal but broke down under pressure. Ask the tutor to interrupt with one question, then help you return to the original point.',
      '准备一句排练时会说、紧张时却说不出的话。请老师用问题打断一次，再帮你回到原来的论点。',
    ],
  },
  'memrise-alternative': {
    brand: 'Memrise',
    url: 'https://www.memrise.com/',
    scene: 'idiom',
    related: 'english-vocabulary-test',
    theme: ['Use New Phrases Aloud', '新短语开口练'],
    focus: ['using an idiom in conversation', '在对话中用习语'],
    official: [
      'Memrise features video clips of native speakers using real expressions. Seeing a speaker’s reaction can help you connect a phrase with the moment when it sounds natural.',
      'Memrise 提供母语者使用真实表达的视频片段。观察说话者的反应，能帮助你判断一个短语在什么时机说出来更自然。',
    ],
    trade: [
      'Use video to collect examples with a concrete context. Turn to AITalk when you recognize an expression immediately but cannot retrieve it while planning your own weekend.',
      '想积累有场景的例句，可以看视频。听到就懂、自己安排周末时却想不起来，可以用 AITalk 练主动调用。',
    ],
    experiment: [
      'Say the idiom in a plan that depends on weather. Change the uncertainty to a delayed flight. Finish by giving the same message in plain English and check whether the timing is still clear.',
      '先把习语用在受天气影响的计划中，再把不确定因素换成航班延误。最后用普通英语表达同样的意思，检查时间安排是否仍然清楚。',
    ],
    question: [
      'When does “play it by ear” sound unhelpful?',
      '什么时候说 play it by ear 显得不合适？',
    ],
    answer: [
      'Someone buying a ticket may need a firm answer now. Offer a decision deadline, such as “I’ll confirm by six.” Practice saying the deadline first and explain the uncertainty afterward.',
      '对方准备买票时，可能需要你立即决定。可以先承诺 I’ll confirm by six，再解释为什么暂时无法确定。',
    ],
  },
  'tooter-vs-aitalk': {
    brand: 'Tooter',
    url: 'https://tooter.live/',
    scene: 'airport',
    related: 'english-shadowing-practice',
    theme: ['Travel English Roleplay', '旅行英语实练'],
    focus: ['describing lost luggage', '描述遗失行李'],
    official: [
      'Tooter presents an AI tutor with a guided learning plan, roleplay and corrections. A plan can be useful if you are preparing for a trip and want help deciding what to study each day.',
      'Tooter 介绍了 AI 导师、学习计划、角色扮演和纠错。准备出行时，如果需要有人安排每天练什么，可以先了解课程计划。',
    ],
    trade: [
      'Look at Tooter for a study sequence. Try AITalk when a particular interaction is urgent and you want to rehearse it immediately, then continue with an unscripted conversation after signing in.',
      '需要连续学习安排，可先看 Tooter。如果眼下只想搞定一次具体沟通，可以马上在 AITalk 排练，登录后再进行开放式对话。',
    ],
    experiment: [
      'Describe a bag without saying its brand. Ask for a reference number, repeat the number back and check the next step. Change the color and the identifying mark on your next attempt.',
      '不提品牌，描述一件行李。索要查询编号，复述确认，然后询问下一步。第二次试说时换掉颜色和识别标记。',
    ],
    question: [
      'Which details make the description useful?',
      '哪些细节真正有助于找到行李？',
    ],
    answer: [
      'Start with the type of bag and size. Add a visible mark like a ribbon or a damaged wheel. Use an invented claim number during practice and leave real travel documents out of the exercise.',
      '先说类型和尺寸，再加丝带或损坏的轮子等可见标记。练习使用虚构的查询编号，无需提供真实旅行证件。',
    ],
  },
};

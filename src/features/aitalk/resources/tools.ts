import type { ToolSlug } from '../lib/resource-links';
import { scenes, type Pair } from './scenarios';

export const speaking = [scenes.lunch, scenes.interview, scenes.debate];
export const shadowing = [scenes.coffee, scenes.directions, scenes.meeting];
type Tool = {
  theme: Pair;
  intro: Pair;
  method: Pair;
  read: Pair;
  apply: Pair;
  question: Pair;
  answer: Pair;
  next: ToolSlug;
};
export const tools: Record<ToolSlug, Tool> = {
  'english-level-test': {
    theme: ['10 Free Questions', '免费十题自测'],
    intro: [
      'Try ten questions on grammar, meaning and tone. Get a score and a place to start studying without signing up.',
      '免费回答十道关于语法、含义和语气的题，立即查看得分、错题解析和适合自己的练习起点，无需注册。',
    ],
    method: [
      'Take the first pass without a dictionary. The opening questions test sentence patterns. Later ones ask what a speaker means or how strongly a writer supports a claim. Flag one answer you guessed, even if it was right.',
      '第一轮先不用词典。前面几题检查句型，后面需要判断说话人的言外之意和作者的肯定程度。即使猜对了，也记下最没把握的一题。',
    ],
    read: [
      'For 0–3, practice the subject and verb in short statements. For 4–7, tell a short story using a time marker and a reason. For 8–10, compare two ways of making a suggestion and explain which sounds more confident.',
      '答对 0 至 3 题时，先练短句里的主语和动词。答对 4 至 7 题，试着用时间标志和原因讲一段经历。答对 8 至 10 题，比较两种提建议的方式，解释哪种语气更肯定。',
    ],
    apply: [
      'Turn “I missed the bus” into a sequence. Explain when you left home, what had already happened and what you would change tomorrow. If a verb slows you down, build a simpler version and say both.',
      '把 I missed the bus 扩成一段经历。说明何时离家、当时已经发生什么、明天会怎样调整。遇到卡住的动词，换成简单版本，再对照说一遍。',
    ],
    question: [
      'Can I convert a score into a CEFR level?',
      '能将分数换算成 CEFR 等级吗？',
    ],
    answer: [
      'Ten written items sample a few skills. They cannot establish a CEFR level or predict an examination result. Check listening and spontaneous speech separately before choosing a course.',
      '十道书面题只覆盖部分能力，无法确定 CEFR 等级或预测考试成绩。选课前还应单独检查听力和即兴表达。',
    ],
    next: 'english-speaking-test',
  },
  'english-vocabulary-test': {
    theme: ['8 Context Questions', '八道语境题'],
    intro: [
      'Check word meanings and natural combinations in eight everyday situations. See why each choice fits, free with no login.',
      '在八个日常情境中检查词义、搭配和语气。选完即可查看答案和中文解释，免登录免费练习。',
    ],
    method: [
      'Read the entire situation before looking at the choices. Predict a plain English substitute. A word can make sense on its own and still sound strange next to the noun that follows it.',
      '先读完整语境，再看选项。试着用简单英语猜出一个替换说法。有些词单独看符合意思，和后面的名词放在一起却不自然。',
    ],
    read: [
      'Sort mistakes into meaning, word partners and tone. If you knew a word but missed its partner, keep the whole phrase in your notes. If tone caused trouble, record who was speaking and how the listener might feel.',
      '把错题分成词义、搭配、语气三类。如果认识单词却错在搭配，记下整个短语。语气拿不准时，标注说话人身份和听者的感受。',
    ],
    apply: [
      'Imagine two people sharing a charger. Describe the same exchange from the owner’s side and the visitor’s side. Change the object to a book and keep track of who expects to get it back.',
      '想象两个人共用充电器，分别站在物主和来访者的角度描述这件事。把物品换成书，注意最后期待拿回物品的人是谁。',
    ],
    question: [
      'Does this estimate how many words I know?',
      '能估算我的总词汇量吗？',
    ],
    answer: [
      'The eight items measure recognition in selected contexts. To check active recall, cover the choices and use each expression in a new sentence a day later.',
      '八道题检查特定语境里的识别能力。要检验能否主动调用，隔天遮住选项，把每个表达用进新句子。',
    ],
    next: 'english-shadowing-practice',
  },
  'english-grammar-test': {
    theme: ['Free Grammar Quiz', '免费语法练习'],
    intro: [
      'Work through eight short sentences on agreement, tense and word order. Get instant explanations without an account.',
      '用八个短句练习主谓一致、时态、语序等常见难点。每题都能立即查看解析和正确形式，免费免登录。',
    ],
    method: [
      'Read the sentence aloud with the blank. Find the main noun, the time of the action and the words on either side of the gap. Decide what kind of word is missing before you consider the endings.',
      '先把带空格的句子读出来。找出核心名词、动作时间和空格前后的词。判断缺少哪类词，再看具体词尾。',
    ],
    read: [
      'A missed tense question calls for a timeline. For agreement, cross out the words between the subject and verb. For word order, underline the opening phrase that turns a direct question into an indirect one.',
      '时态错了就画时间线。主谓一致错了就划掉主语和谓语之间的修饰词。语序错了就标出让直接问句变成间接问句的引导语。',
    ],
    apply: [
      'Ask “Where is the platform?” Now start again with “Do you know…” and listen to the position of the verb. Repeat with the nearest bank, the ticket office and a departure gate.',
      '先问 Where is the platform? 再用 Do you know… 开头，听动词位置的变化。换成最近的银行、售票处和登机口继续练。',
    ],
    question: [
      'Why can several options sound familiar?',
      '为什么多个选项听起来都熟悉？',
    ],
    answer: [
      'A familiar form might belong to another time or another subject. Change one detail until a rejected choice becomes grammatical. This tells you exactly which clue mattered in the original sentence.',
      '熟悉的形式可能适用于不同的时间或主语。改变一个细节，让原本错误的选项成立，从而找出决定原句答案的线索。',
    ],
    next: 'english-level-test',
  },
  'english-listening-test': {
    theme: ['8 Audio Questions', '八段听力练习'],
    intro: [
      'Listen to eight short messages about times, places and plans. Check transcripts and answer explanations for free without login.',
      '听八段关于时间、地点和计划的英语短消息，练习抓取关键信息，免费查看原文和答案解析，无需登录。',
    ],
    method: [
      'Read the question first. Play the message once with the transcript closed. Jot down one detail, listen for a change of plan and choose the final arrangement. Replay after answering to find the phrase you missed.',
      '先读问题，收起原文，听一遍消息。记下一个细节，留意计划变更，选出最终安排。回答后重听，找到刚才漏掉的短语。',
    ],
    read: [
      'Compare what you heard with the transcript. If you caught both times but picked the first one, focus on contrast words. If the numbers themselves were hard to separate, slow down and repeat the pair in isolation.',
      '对照原文。如果两个时间都听到了却选择第一个，重点关注转折词。如果数字本身听不清，就单独把这两个数字慢读对比。',
    ],
    apply: [
      'Leave a voice note for a friend. Suggest a meeting at nine, move it to half past nine and add a new location. Listen tomorrow and write down only the details your friend needs to act on.',
      '给朋友模拟留一段语音。先约九点，再改到九点半，并换个地点。明天回听，只写下朋友真正需要执行的安排。',
    ],
    question: [
      'What if there is no sound on my device?',
      '设备没有声音怎么办？',
    ],
    answer: [
      'The Listen button uses a speech voice supplied by your browser or device. Check your audio output and English voice settings. Open the transcript for reading practice if audio is unavailable and mark that attempt separately.',
      '朗读使用浏览器或设备提供的语音。请检查声音输出和英语语音设置。没有语音时可展开原文做阅读练习，单独标注这次成绩。',
    ],
    next: 'english-pronunciation-test',
  },
  'english-pronunciation-test': {
    theme: ['Sounds and Stress', '辨音与重音自测'],
    intro: [
      'Try eight sound and stress questions. Listen, record and compare your pronunciation with the examples for free.',
      '用八道题检查元音、辅音与单词重音。可以试听、录下自己的声音并回放比较，免费体验，无需登录。',
    ],
    method: [
      'Say the three options before listening. Cover the spelling and listen for the first sound, vowel or stressed syllable named in the question. Record the pair you find hardest and play it back before moving on.',
      '听之前先读三个选项。遮住拼写，注意问题指定的开头音、元音或重读音节。把最难的一组录下来，换题前回听。',
    ],
    read: [
      'The score counts sound choices. A correct choice can still be difficult to say. Keep two lists, one for differences you cannot hear yet and one for differences you hear clearly but cannot produce consistently.',
      '得分统计辨音选择。选对了也可能读不出来。分别记录仍然听不出的区别，以及能听清但还不能稳定发出的区别。',
    ],
    apply: [
      'Say “I need a seat” and “I need to sit.” Keep the volume steady and compare the vowel quality. Ask a listener to write down the last word without seeing your script. Swap the order on the next recording.',
      '分别说 I need a seat 和 I need to sit。保持音量稳定，比较元音音质。请听者不看原文写下最后的单词，下次录音时交换顺序。',
    ],
    question: [
      'Does the microphone grade my accent?',
      '麦克风会给口音打分吗？',
    ],
    answer: [
      'Only the multiple-choice answers count. Replay lets you judge clarity for yourself. Browser voices vary by accent and may read isolated words differently from sentences. Use the written sound explanation as a second reference.',
      '只统计选择题答案。回放可用于判断清晰度。不同设备语音口音有差异，孤立单词的读音也可能与句中不同。请同时参考文字辨音说明。',
    ],
    next: 'english-shadowing-practice',
  },
  'english-speaking-test': {
    theme: ['Free Online Self-Assessment', '免费限时口语练习'],
    intro: [
      'Try 3 online questions with a 45-second timer, optional recording and sample answers. Get a self-check summary without signing up.',
      '用三个各限时 45 秒的问题练习日常表达、工作经历和观点陈述。录音回听，逐项自评，免费免登录。',
    ],
    method: [
      'Read or listen to the question. Give yourself just two cue words. Record a response or start the timer and speak aloud. Wait until you finish before listening to the model so your first attempt reflects your own choices.',
      '阅读或听题，只给自己两个提示词。录音回答或启动计时器直接说。说完再听示范，保留第一遍真实的组织过程。',
    ],
    read: [
      'Each round has three checks. A total of nine means you marked every criterion yourself. Compare individual rounds first. A strong personal story beside a weak opinion often means you need practice giving evidence.',
      '每轮三项，九项全勾表示你认为各项均已做到。先比较不同轮次。经历讲得好而观点说不清，可能需要重点练习用例子支持立场。',
    ],
    apply: [
      'If you run out of time, move the conclusion to the first sentence. Keep one example, cut the background and record again. If you finish too early, add the consequence of your decision instead of repeating the reason.',
      '时间不够就把结论提前到第一句，保留一个例子，减少背景，再录一次。结束太早可以补充决定的后果，避免重复理由。',
    ],
    question: ['Is this an official speaking score?', '这是正式的口语成绩吗？'],
    answer: [
      'The checklist tracks your own observations about relevance, detail and timing. It has no examiner or automated speech rating and cannot predict IELTS or TOEFL bands.',
      '清单记录你自己对切题程度、细节和时间的判断。没有考官或自动语音评分，无法预测雅思或托福分数。',
    ],
    next: 'speaking-time-calculator',
  },
  'english-shadowing-practice': {
    theme: ['Listen and Repeat', '听读与复述'],
    intro: [
      'Follow three everyday English lines. Hide the script, shadow the speaker and replay your own recording without signing up.',
      '跟读三段日常英语。隐藏原文，紧跟示范朗读，录下自己的声音回放对照，免费体验，无需注册。',
    ],
    method: [
      'Listen once for meaning. On the next play, start just behind the voice and keep moving even if one word drops out. Then make a separate recording from memory. Use headphones during playback to hear the pauses clearly.',
      '第一遍听懂意思，第二遍稍落后示范开口，漏掉一词也继续。然后单独录下凭记忆复述的版本。试听时可戴耳机听清停顿。',
    ],
    read: [
      'Check stressed words, phrase boundaries and recall separately. If rhythm feels smooth only with the text visible, cover the last phrase first. Gradually hide more of the script until the entire thought stays together.',
      '分别检查重读词、意群边界和记忆。如果只有看着原文才顺畅，先遮住最后一个意群，再逐步隐藏更多内容，直到能连贯表达。',
    ],
    apply: [
      'Mark a small break after each complete idea. Tap the table only on words that carry new information. Repeat the same rhythm with a different drink, landmark or deadline so you can reuse the pattern in conversation.',
      '在完整意思后标一个短暂停顿，只在传递新信息的词上轻敲桌面。换掉饮品、地标或截止时间，保持节奏，把句型用进对话。',
    ],
    question: [
      'Should I record while the model is playing?',
      '需要一边播放一边录音吗？',
    ],
    answer: [
      'Shadow during playback, then use the recorder for a clean solo attempt. The controls keep these actions separate so you can hear your voice clearly. Compare one phrase at a time.',
      '播放时跟读，之后单独录音。播放和录音分开操作，方便听清自己的声音。每次只比较一个意群。',
    ],
    next: 'english-listening-test',
  },
  'speaking-time-calculator': {
    theme: ['Words to Minutes', '英文词数转时长'],
    intro: [
      'Paste an English speech, adjust words per minute and include pauses. See the estimated minutes and seconds instantly for free.',
      '粘贴英文讲稿，调整每分钟词数和额外停顿时间，即时查看预计分钟数和秒数，免费使用，无需登录。',
    ],
    method: [
      'Paste only the words you will say. Set your speaking rate in words per minute (WPM). Enter a single total for planned silence, including slide changes and moments when the audience reads on its own.',
      '只粘贴实际会说出的内容。用每分钟词数（WPM）设置语速，填入全部计划停顿的总秒数，包括换页和观众自行阅读的时间。',
    ],
    read: [
      'Divide words by WPM, multiply by 60 and add pause seconds. Round the result up to the next whole second when necessary. At 120 WPM a 300-word talk needs 150 seconds. With 15 seconds of silence it runs 2 minutes 45 seconds.',
      '词数除以每分钟词数，再乘以 60，加上停顿秒数，结果有小数时向上取整到整秒。300 词按每分钟 120 词计算需要 150 秒，再停顿 15 秒就是 2 分 45 秒。',
    ],
    apply: [
      'Time yourself reading 100 words aloud. If that takes 50 seconds, your rate is 120 WPM. Use the rate for the full script, then time a live rehearsal with slides and adjust your pause allowance.',
      '计时朗读 100 词。若用时 50 秒，语速就是每分钟 120 词。用这一速度估算全文，再配合幻灯片完整排练，修正额外停顿。',
    ],
    question: [
      'How are numbers and contractions counted?',
      '如何统计数字和缩写？',
    ],
    answer: [
      'Words joined by internal apostrophes or hyphens count as one. Digits count as a token. Spell out dates, prices and acronyms as you will say them. This counter is designed for space-separated English scripts.',
      '词内部的撇号或连字符不拆分计数，连续数字算一项。日期、金额和缩略语请写成实际口述形式。计算器适用于以空格分词的英文讲稿。',
    ],
    next: 'english-speaking-test',
  },
};

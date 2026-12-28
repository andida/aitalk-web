export type QuizItem = {
  prompt: string;
  choices: [string, string, string];
  correct: number;
  reason: [string, string];
  audio?: string;
};
function q(
  prompt: string,
  choices: QuizItem['choices'],
  correct: number,
  en: string,
  zh: string,
  audio?: string
): QuizItem {
  return { prompt, choices, correct, reason: [en, zh], audio };
}

export const quizzes = {
  'english-level-test': [
    q(
      'Sam ___ the early bus every Monday.',
      ['take', 'takes', 'taking'],
      1,
      'A repeated routine calls for the present simple. A single person like Sam takes the third-person ending.',
      '每周一重复发生的事用一般现在时。Sam 是第三人称单数，动词要加 s。'
    ),
    q(
      'Which question asks about frequency?',
      ['How often do you go?', 'How long is the class?', 'When does it start?'],
      0,
      'A reply like “twice a week” tells you how often something happens. Duration needs a length of time.',
      '每周两次说明频率，用 how often 提问。how long 则问持续了多久。'
    ),
    q(
      'We missed the train, ___ we took a taxi.',
      ['although', 'because', 'so'],
      2,
      'Missing the train caused the change of plan. Put the result after “so” and the reason after “because”.',
      '误车是原因，打车是结果。so 后面接结果，because 后面接原因。'
    ),
    q(
      'I ___ this jacket since college.',
      ['own', 'have owned', 'am owning'],
      1,
      'The ownership began in college and continues today. Use the present perfect to connect those two points.',
      '从大学起一直拥有这件外套，过去和现在有联系。since 加起点，搭配现在完成时。'
    ),
    q(
      'A colleague says “I’m tied up until noon.” What should you do?',
      [
        'Call back this afternoon.',
        'Offer to fix a cable.',
        'Ask them to leave now.',
      ],
      0,
      'Being tied up means being occupied. Suggest a time after the constraint ends to make the reply useful.',
      'tied up 是抽不开身。中午过后再联系，既理解了意思又给出了行动。'
    ),
    q(
      'By the time I arrived, the workshop ___ already ___.',
      ['has / started', 'is / starting', 'had / started'],
      2,
      'Two events happened in the past. The past perfect marks the one that happened before the arrival.',
      '两个动作都在过去，开课更早。用过去完成时标出先后顺序。'
    ),
    q(
      'Which reply politely pushes back against a deadline?',
      [
        'You picked a bad day.',
        'Could we allow another day for testing?',
        'I agree with Friday.',
      ],
      1,
      'A specific request with a reason gives the other person something to negotiate without assigning blame.',
      '多留一天做测试，既提出具体请求又解释原因，便于对方协商。'
    ),
    q(
      'If we had booked earlier, we ___ less last night.',
      ['would have paid', 'would pay', 'will have paid'],
      0,
      'The chance has passed. Pair a past perfect condition with “would have” and a past participle for the imagined result.',
      '机会已经过去。对过去的假设用 had booked，想象中的结果用 would have paid。'
    ),
    q(
      '“The proposal is sound, if somewhat ambitious.” What is the speaker doing?',
      [
        'Rejecting every part',
        'Promising a quick result',
        'Approving with a reservation',
      ],
      2,
      'Here “if” introduces a concession. The speaker accepts the reasoning while hinting at a concern about scope.',
      '这里 if 表示让步。说话者肯定方案的合理性，同时觉得目标或许有些大。'
    ),
    q(
      'Choose the sentence that makes the most cautious claim.',
      [
        'The trial proves the cause.',
        'The findings are consistent with a possible link.',
        'The link is beyond doubt.',
      ],
      1,
      'Consistency with an explanation leaves room for alternatives. A claim of proof rules those possibilities out.',
      '与某种解释相符，仍然保留其他可能。用 possible link 比直接断定因果更谨慎。'
    ),
  ],
  'english-vocabulary-test': [
    q(
      'The train is due at six. Here “due” means…',
      ['expected', 'delayed', 'paid for'],
      0,
      'A train that is due at six is expected then. In another context a bill can also be due for payment.',
      '车次说明里的 due 指预计到达。换到账单语境，due 才可能表示到期应付。'
    ),
    q(
      'Please ___ a seat while I find your file.',
      ['hold', 'take', 'carry'],
      1,
      '“Take a seat” is the conventional invitation to sit down. “Hold a seat” usually means to reserve it.',
      'take a seat 是请坐。hold a seat 通常指帮别人留一个座位。'
    ),
    q(
      'Could I ___ your charger for an hour?',
      ['lend', 'owe', 'borrow'],
      2,
      'The person receiving the charger borrows it. The owner lends it to someone. Switch speakers and try both verbs.',
      '借入用 borrow，借出用 lend。换成充电器的主人再把这句话说一次。'
    ),
    q(
      'The room was so cramped that we could barely turn around.',
      ['cold', 'crowded and tight', 'poorly lit'],
      1,
      'The clue is movement. A cramped space leaves very little room, even when the lighting and temperature are fine.',
      '几乎转不了身是关键线索。cramped 形容空间逼仄，与光线和室温无关。'
    ),
    q(
      'We had to put off the picnic until May. What happened?',
      ['It was postponed.', 'It started early.', 'It was canceled forever.'],
      0,
      '“Until May” points to a new date. Put off means delay here, while call off would mean cancel.',
      'until May 指向新日期。put off 是推迟，call off 才是取消。'
    ),
    q(
      'A tentative booking is…',
      ['fully paid', 'nonrefundable', 'subject to confirmation'],
      2,
      'A tentative plan can still change. Ask what needs to happen before you treat the booking as final.',
      '暂定的安排还有变数。可以追问需要什么条件才算最终确认。'
    ),
    q(
      'Which verb fits? “We need to ___ a balance between speed and accuracy.”',
      ['catch', 'strike', 'lift'],
      1,
      '“Strike a balance” describes a compromise between competing goals. Try it with work and rest as a second pair.',
      'strike a balance 是固定搭配，表示在两个目标之间取得平衡。还可以用工作和休息造句。'
    ),
    q(
      '“Her reply was blunt.” What might a friend have noticed?',
      ['It was very direct.', 'It was hard to hear.', 'It was full of praise.'],
      0,
      'Blunt describes a direct tone that may sound insensitive. “Frank” can describe similar honesty with less criticism.',
      'blunt 指直率到可能有些生硬。要表达坦诚但少一些负面色彩，可以试试 frank。'
    ),
  ],
  'english-grammar-test': [
    q(
      'We saw ___ owl near the station.',
      ['a', 'an', 'any'],
      1,
      'Owl begins with a vowel sound. Say the next word before choosing the article. The sound matters more than the spelling.',
      'owl 以元音音素开头，用 an。先读出后面的词，再按实际发音选择冠词。'
    ),
    q(
      'The list of changes ___ on my desk.',
      ['are', 'were', 'is'],
      2,
      'The subject is the singular word “list”. Remove the phrase “of changes” to hear which verb agrees.',
      '主语中心词是单数 list。把 of changes 暂时拿掉，动词就容易选了。'
    ),
    q(
      'How ___ information do we need?',
      ['much', 'many', 'few'],
      0,
      'Information is normally uncountable in English. Count pieces of information if you need a number.',
      'information 通常不可数，用 much。如果要数具体条目，可以说 pieces of information。'
    ),
    q(
      'I look forward to ___ you.',
      ['meet', 'meeting', 'met'],
      1,
      'In “look forward to”, the final word is a preposition. Follow it with a noun or an -ing form.',
      '这里的 to 是介词，后接名词或动名词。可以先用 the meeting 替换来验证。'
    ),
    q(
      'We ___ there twice last year.',
      ['have gone', 'go', 'went'],
      2,
      'Last year is a finished period. Use the simple past even though the sentence counts several visits.',
      'last year 划定了已经结束的时间段。即使提到两次，也用一般过去时。'
    ),
    q(
      'Could you tell me where ___?',
      ['the exit is', 'is the exit', 'does the exit be'],
      0,
      'An embedded question uses statement order. Keep “the exit” before its verb when you add the polite opening.',
      '礼貌问句里嵌入的从句用陈述语序。主语 the exit 要放在 is 前面。'
    ),
    q(
      'The tickets ___ by email yesterday.',
      ['send', 'were sent', 'are sending'],
      1,
      'The tickets received the action. Use the past form of “be” followed by the past participle of send.',
      '票是被发送的对象。昨天表示过去，复数 tickets 对应 were，后面接 sent。'
    ),
    q(
      'I wish I ___ more time right now.',
      ['have', 'will have', 'had'],
      2,
      'The past form after “wish” marks distance from present reality. Right now tells you when the wish applies.',
      'wish 后的过去式可以表示与当下事实相反。right now 说明想改变的是现在的情况。'
    ),
  ],
  'english-listening-test': [
    q(
      'When will the train actually leave?',
      ['8:15', '8:50', '9:15'],
      1,
      'The speaker corrects an earlier time. Repeat only the final departure time and stress the last syllable of fifteen when contrasting it with fifty.',
      '说话者先说原时间再更正。只复述最终发车时间，并留意 fifteen 与 fifty 的重音。',
      'The eight fifteen train is delayed. It will now leave at eight fifty.'
    ),
    q(
      'Which item should you bring?',
      ['A blue folder', 'A notebook', 'A red folder'],
      2,
      'The blue folder is already there. Listen for the object after the request, then repeat the color with its noun.',
      '蓝色文件夹已经有了。留意请求后面的物品，把颜色和名词一起复述。',
      'I have the blue folder and my notebook. Could you bring the red folder?'
    ),
    q(
      'Where should you meet?',
      ['Outside the bakery', 'Inside the station', 'At the library'],
      0,
      'The closed entrance rules out the original meeting point. The bakery is the landmark for the replacement.',
      '车站入口关闭，原集合点失效。面包店是新地标，还要听清 outside。',
      'The station entrance is closed. Meet me outside the bakery across from the library.'
    ),
    q(
      'How many tickets do they still need?',
      ['Four', 'Two', 'Six'],
      1,
      'Six places minus the four already booked leaves two. Listen for the difference between the total and the remaining amount.',
      '共六人，已订四张，还缺两张。把总数和已完成的数量分别记下来。',
      'There are six of us going, and I already booked four tickets. Can you get the rest?'
    ),
    q(
      'Why did the caller leave a message?',
      ['To cancel lunch', 'To book a table', 'To ask about ingredients'],
      2,
      'The caller already has a reservation. The request is about what goes into a dish, which matters more than the opening details.',
      '订位已经完成。来电者最后问的是菜的配料，这才是留言目的。',
      'Hi, I booked lunch for Friday. Could you let me know whether the soup contains dairy?'
    ),
    q(
      'What should happen before the report goes out?',
      ['Check the figures', 'Change the title', 'Book a meeting'],
      0,
      '“Once” sets a condition for sending. Say the two actions in the order in which they need to happen.',
      'once 引出发送前要完成的条件。按实际执行顺序复述这两个动作。',
      'The title looks fine. Once you have checked the figures, send the report to the team.'
    ),
    q(
      'Which day works for both people?',
      ['Monday', 'Thursday', 'Tuesday'],
      1,
      'One person offers two dates and the other removes one. Keep the second option rather than the first day you heard.',
      '一人给出两个日期，另一人排除了其中一个。听完限制条件再决定。',
      'You said Tuesday or Thursday. I am away until Wednesday night, so let’s go with the second option.'
    ),
    q(
      'What does the speaker imply about the walk?',
      ['It was too short.', 'It was indoors.', 'It took longer than expected.'],
      2,
      'Compare the promised duration to the actual arrival. A contrast in times can imply a complaint even without the word “late”.',
      '对比预计耗时和实际到达时间。说话者没直接说迟到，也能从时间差听出抱怨。',
      'So much for a ten minute walk. We left at noon and arrived just before one.'
    ),
  ],
  'english-pronunciation-test': [
    q(
      'Which word has the same vowel as “seat”?',
      ['fit', 'sit', 'feet'],
      2,
      'Hold the vowel in “feet” and keep the tongue high. Alternate feet and fit slowly, then say “These shoes fit my feet.”',
      'feet 和 seat 的元音相同。交替读 feet 和 fit，再把两个词放进一句话。'
    ),
    q(
      'Which word begins with the sound in “very”?',
      ['vest', 'west', 'best'],
      0,
      'For vest, let the upper teeth touch the lower lip lightly. West begins with rounded lips instead. Feel the difference before speeding up.',
      '读 vest 时上齿轻触下唇，读 west 时双唇收圆。先慢慢感觉区别。'
    ),
    q(
      'Which ending sounds like the end of “walked”?',
      ['played', 'washed', 'wanted'],
      1,
      'Washed ends in a short /t/ sound. Keep it attached to the last syllable instead of adding a separate vowel.',
      'washed 和 walked 都以 /t/ 结尾。把尾音接紧，避免额外增加一个元音。'
    ),
    q(
      'Which word starts with a voiced “th” as in “they”?',
      ['thank', 'thin', 'those'],
      2,
      'Place a finger lightly on your throat. The start of those has vibration, while the beginning of thin has air without that buzz.',
      '读 those 开头时声带振动。轻触喉部，再和只有气流的 thin 比较。'
    ),
    q(
      'Where is the strongest syllable in “banana”?',
      ['Middle', 'First', 'Last'],
      0,
      'Say ba-NA-na. Keep the two surrounding syllables light so the middle vowel stands out without shouting.',
      'banana 重音在中间。前后两个音节轻读，让中间的元音更突出。'
    ),
    q(
      'Which word rhymes with “phone”?',
      ['done', 'stone', 'gone'],
      1,
      'Phone and stone share the vowel and final consonant. Try “My phone fell on a stone” in a single breath.',
      'phone 和 stone 的韵母部分相同。连读例句时注意保留最后的鼻音。'
    ),
    q(
      'Which word begins like “ship”?',
      ['sip', 'chip', 'shop'],
      2,
      'The first sound in shop can continue as a steady stream of air. Chip begins with a brief closure before the air comes out.',
      'shop 开头的气流可以持续，chip 则需要先短暂阻断气流再放开。'
    ),
    q(
      'Which stress pattern fits the noun in “a new record”?',
      ['RE-cord', 're-CORD', 'Both syllables unstressed'],
      0,
      'The noun usually stresses the first syllable. Compare it with the verb in “I record a new song” and hear the beat move.',
      '作名词时通常重读第一个音节。换成动词 record 再读，感受重音的位置变化。'
    ),
  ],
} satisfies Record<string, QuizItem[]>;

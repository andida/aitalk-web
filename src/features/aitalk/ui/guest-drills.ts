export type GuestTurn = {
  question: string;
  choices: [string, string];
  correct: 0 | 1;
  why: string;
  whyZh: string;
};

export const guestDrills = {
  home: [
    {
      question: 'What name is the reservation under?',
      choices: [
        'I booked a table for four.',
        'It’s under Lee. A table for four.',
      ],
      correct: 1,
      why: '“Under Lee” tells the host which booking to look up. Four tells them the size of your party.',
      whyZh: '“Under Lee” 是说用 Lee 的名字订的，four 只说明人数。',
    },
    {
      question: 'I have you down for Thursday. Is that right?',
      choices: [
        'Could we move it to Friday instead?',
        'Could we move it at Friday instead?',
      ],
      correct: 0,
      why: 'Move a booking to a day. Use at for a clock time, such as “at seven”.',
      whyZh: '把预订改到某天用 move it to。at 后接具体时刻，如 at seven。',
    },
    {
      question: 'We have a table at eight. Does that work?',
      choices: [
        'Eight works for us. Thank you!',
        'Eight work for us. Thank you!',
      ],
      correct: 0,
      why: 'Eight means one time slot, so the verb is “works”. Now try suggesting a different time.',
      whyZh: 'Eight 在这里指一个时间点，动词用 works。再试着换个时间。',
    },
  ],
  free: [
    {
      question: 'Would you like a table inside or outside?',
      choices: [
        'Outside, please. Is there a table in the shade?',
        'Yes, please. Thank you.',
      ],
      correct: 0,
      why: 'Name one of the two options first. Then add a request about your seat.',
      whyZh: '先回答选室内还是室外，再补充对座位的要求。',
    },
    {
      question: 'Your room will be ready at three. What would you like to do?',
      choices: [
        'Could I leave my luggages here?',
        'Could I leave my luggage here?',
      ],
      correct: 1,
      why: 'Luggage is uncountable in English. To give a number, say “two bags”.',
      whyZh: 'Luggage 不可数。想说有两件行李，可以说 two bags。',
    },
    {
      question: 'How about moving our call to three?',
      choices: [
        'I’m free since three to four.',
        'I’m free from three to four.',
      ],
      correct: 1,
      why: 'Use “from” and “to” for a time window. Try the same sentence with your real schedule.',
      whyZh: '用 from 和 to 表示时间段。现在换成你自己有空的时间。',
    },
  ],
  work: [
    {
      question: 'Could we move our meeting to Thursday?',
      choices: ['We met last Thursday.', 'Sure. Would Thursday morning work?'],
      correct: 1,
      why: '“Would Thursday morning work?” offers a time and invites the other person to confirm it.',
      whyZh: '用 Would Thursday morning work? 提议一个具体时间，请对方确认。',
    },
    {
      question: 'I have a call at ten. How about eleven?',
      choices: ['Eleven works for me.', 'Eleven works with me.'],
      correct: 0,
      why: '“Works for me” means the time fits your schedule. Try adding how long you can stay.',
      whyZh: '用 works for me 表示这个时间合适。试着再说说你能开多久的会。',
    },
    {
      question:
        'Great. I’ll send a new invite. What could you ask about preparation?',
      choices: [
        'Should I bring the sales figures?',
        'Did you get my calendar invite?',
      ],
      correct: 0,
      why: 'Asking what to bring helps you prepare. Try replacing “the sales figures” with something you use at work.',
      whyZh:
        '问要带什么资料才是在确认准备工作。把 the sales figures 换成你工作中会用的材料。',
    },
  ],
  travel: [
    {
      question: 'Where are you headed today?',
      choices: ['I’m going to Oxford.', 'I’m coming from Oxford.'],
      correct: 0,
      why: '“Headed” asks about your destination. “From” gives your starting point.',
      whyZh: '这里 headed 问你要去哪里。from 表示出发地。',
    },
    {
      question: 'Would you like a single or a return ticket?',
      choices: [
        'Two passengers, please.',
        'A return, please. I’ll be back on Sunday.',
      ],
      correct: 1,
      why: 'A return ticket covers both journeys. A single covers only the trip there.',
      whyZh: 'return 是往返票，single 是单程票。这里问的是票种。',
    },
    {
      question: 'You’ll need to change trains. What would you ask next?',
      choices: [
        'Is this a return ticket?',
        'How much time do I have to change?',
      ],
      correct: 1,
      why: 'Ask about the connection so you know how quickly you need to find the next train.',
      whyZh: '接着问换乘时间，就知道要多快找到下一班车。',
    },
  ],
  partner: [
    {
      question: 'What did you do last Saturday?',
      choices: ['I went to the market.', 'I go to the market.'],
      correct: 0,
      why: 'Last Saturday is over. Use the past tense “went”. Try adding who came with you.',
      whyZh: '上周六已经过去，用 went。试试再加上和谁一起去的。',
    },
    {
      question: 'What did you buy at the market?',
      choices: ['I bought some tomato.', 'I bought a few tomatoes.'],
      correct: 1,
      why: 'Use “a few tomatoes” for several whole tomatoes. “Some tomato” could mean part of one.',
      whyZh: '几个完整的西红柿用 a few tomatoes。some tomato 也可能指一部分。',
    },
    {
      question: 'I made soup with those tomatoes. What would you ask me next?',
      choices: [
        'Did you make it for anyone?',
        'What time does the market open?',
      ],
      correct: 0,
      why: 'Both questions are grammatical. Asking who shared the soup follows the newest detail.',
      whyZh: '两句语法都对。问和谁分享了汤，更能接住最新的细节。',
    },
  ],
} satisfies Record<string, GuestTurn[]>;

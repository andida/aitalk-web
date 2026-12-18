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

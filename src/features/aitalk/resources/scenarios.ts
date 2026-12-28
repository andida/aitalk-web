export type Pair = readonly [string, string];
export type Scene = {
  name: Pair;
  prompt: string;
  reply: string;
  listenFor: Pair;
  followUp: string;
  followReply: string;
  change: Pair;
};
export const scenes = {
  booking: {
    name: ['Change a booking', '更改预订'],
    prompt: 'We only have an outdoor table at seven. Would that work?',
    reply: 'Could we sit inside a little later? One of us gets cold easily.',
    listenFor: [
      'Ask for a different arrangement without losing the reservation. Let your voice rise on “later” and pause before giving your reason.',
      '先保留原订位，再询问不同的安排。读到 later 时语调略微上扬，给出原因前稍停。',
    ],
    followUp: 'I can do eight fifteen inside. Should I move the booking?',
    followReply:
      'Yes, please. That’s a table for four at eight fifteen, under Chen.',
    change: [
      'Keep seven o’clock fixed. Ask whether a table near a heater would be available and confirm the group size.',
      '必须七点就餐。询问是否可以安排靠近暖气的位置，并确认人数。',
    ],
  },
  numbers: {
    name: ['Fifteen or fifty?', '分清十五与五十'],
    prompt: 'Did you say we need fifty printed copies by Friday?',
    reply:
      'Just fifteen, please. That’s one copy for each of the fifteen guests.',
    listenFor: [
      'Emphasize the final syllable of fifteen when correcting the number. Listen for the last consonant in guests, especially before a pause.',
      '更正数字时重读 fifteen 的最后一个音节。听听 guests 的结尾辅音是否完整，尤其在停顿之前。',
    ],
    followUp: 'Would you like an extra copy for the host?',
    followReply:
      'Yes, that makes sixteen in total. Please leave them at reception.',
    change: [
      'Reverse the misunderstanding. Order fifty copies, spell out the digits and ask the printer to read back the total.',
      '反过来订五十份。把十位和个位分开说，请对方复述总数。',
    ],
  },
  interview: {
    name: ['Explain a work decision', '面试时解释决策'],
    prompt: 'Tell me about a time you changed your mind at work.',
    reply:
      'I wanted a longer survey, but three customers stopped halfway through. We cut it to five questions.',
    listenFor: [
      'Give your original view and the evidence that changed it. A number makes the change easy for the interviewer to picture.',
      '讲清原来的看法和改变主意的证据。给出数字，让面试官能想象变化前后的区别。',
    ],
    followUp: 'What did you learn from that?',
    followReply: 'Now I watch someone try a draft before I add more questions.',
    change: [
      'Use a real decision from school. Explain the choice in twenty seconds without naming classmates or clients.',
      '换成学习中的真实决定。用二十秒讲清选择，不提同学或客户的姓名。',
    ],
  },
  lunch: {
    name: ['Chat over lunch', '午餐闲聊'],
    prompt: 'What do you usually have for lunch on a workday?',
    reply:
      'I usually pack rice and eggs. On Fridays we walk to the market for noodles.',
    listenFor: [
      'Make the usual routine clear before adding one exception. Listen for a clean change in rhythm when you say “On Fridays”.',
      '先说明日常习惯，再补充例外情况。说到 On Fridays 时听听节奏是否有自然转折。',
    ],
    followUp: 'What would you recommend at the market?',
    followReply:
      'Try the beef noodles by the entrance. Do you like spicy food?',
    change: [
      'Move the chat to breakfast. Keep one habit, add a weekend exception and ask a question about the other person.',
      '话题换成早餐。讲一个习惯和一个周末例外，再问问对方的情况。',
    ],
  },
  hotel: {
    name: ['Ask for a quieter room', '申请换房'],
    prompt: 'Good evening. Is everything all right with your room?',
    reply:
      'The room is lovely, but I can hear the lift all night. Could I move to a quieter floor?',
    listenFor: [
      'Describe the noise before asking for a solution. Keep “could I” together and give “quieter” the strongest beat.',
      '先描述噪音，再请求解决。把 could I 连起来读，突出 quieter 这个关键词。',
    ],
    followUp: 'We can move you tomorrow morning. Does that help?',
    followReply:
      'That would help. Could I leave my bags here until the new room is ready?',
    change: [
      'The hotel is full. Ask for another practical solution tonight and agree on a time to check again tomorrow.',
      '酒店已经满房。请求一个今晚能实行的办法，并约好明天再次询问的时间。',
    ],
  },
  meeting: {
    name: ['Give a project update', '项目进度汇报'],
    prompt: 'Can we still send the drawings to the client today?',
    reply:
      'The drawings are ready. I’m waiting for one signature, so I can send them by four if it arrives.',
    listenFor: [
      'Separate a confirmed fact from a condition. Make the deadline audible and leave space after “ready” so the listener hears the distinction.',
      '把已经确认的事实与前提条件分开。说完 ready 稍停，让对方听清截止时间和条件。',
    ],
    followUp: 'What if we don’t get the signature?',
    followReply:
      'I’ll call the client at four and agree on a new delivery time.',
    change: [
      'Move the deadline to tomorrow. Ask a teammate for one specific action and explain what it would unblock.',
      '截止时间改到明天。向队友提出一项具体请求，解释它能帮助你完成哪一步。',
    ],
  },
  debate: {
    name: ['Defend an opinion', '为观点举证'],
    prompt: 'Should a library stay open later on weekends?',
    reply:
      'I’d try Saturday evenings first. Students on daytime shifts would finally have a quiet place to study.',
    listenFor: [
      'Name one group who benefits and a reason. Try putting the proposal first, then the example. Keep both sentences short enough to invite a challenge.',
      '指出谁能受益，并解释原因。先说建议，再给例子。两句话保持简洁，给对方留出质疑的空间。',
    ],
    followUp: 'How would you know whether the extra hours were worth it?',
    followReply:
      'I’d count evening visitors for a month and compare the numbers with weekday evenings.',
    change: [
      'Argue the other side. Mention staffing costs and offer one less expensive way to help the same students.',
      '换个立场。提到人员成本，再给出一个费用更低、也能帮助这批学生的方案。',
    ],
  },
  coffee: {
    name: ['Order at a café', '咖啡店点单'],
    prompt: 'We’re out of oat milk. Would you like something else?',
    reply: 'Could I have a small black coffee instead? I’ll take it to go.',
    listenFor: [
      'Put the new order in one phrase. If “instead” disappears on playback, repeat just “black coffee instead” before rebuilding the sentence.',
      '把新的订单作为一个意群说完。如果 instead 听不清，先单练 black coffee instead 再还原整句。',
    ],
    followUp: 'Would you like a receipt with that?',
    followReply: 'Yes, please. Could you put it in the bag?',
    change: [
      'Order for two people. Change one drink after you hear the price and check that both drinks are still to go.',
      '替两个人点单。听完价格后更改一杯饮料，确认两杯依然都是外带。',
    ],
  },
  feedback: {
    name: ['Ask for useful feedback', '请求具体反馈'],
    prompt: 'I read your introduction. What kind of feedback would help?',
    reply:
      'Could you mark the sentence where my main point gets lost? I’m trying to make the opening clearer.',
    listenFor: [
      'Request one observable change. A listener can identify a sentence more easily than explain everything that might be wrong with a draft.',
      '把请求落到一个看得见的改动上。指出一句有问题的话，比笼统评价整篇草稿更容易。',
    ],
    followUp: 'The second sentence has three ideas. Which one matters most?',
    followReply:
      'The delivery date matters most. I’ll move it to the first line.',
    change: [
      'Ask someone to comment on your tone in a short email. Find out which phrase sounded too direct and suggest another version.',
      '请对方评价一封短邮件的语气。找出听起来太直接的短语，提出另一种写法。',
    ],
  },
  station: {
    name: ['Catch the right train', '确认换乘信息'],
    prompt: 'The direct train is canceled. You can change at York instead.',
    reply: 'So I change at York. How much time will I have between trains?',
    listenFor: [
      'Echo the station name and ask for the missing detail. Listen for a brief pause before the question so the two actions sound distinct.',
      '先复述换乘站，再问缺少的信息。问句之前留一点停顿，让确认和提问听起来层次分明。',
    ],
    followUp: 'You have twelve minutes to get to platform six.',
    followReply:
      'Twelve minutes, platform six. Is there a lift near the stairs?',
    change: [
      'Imagine that you have heavy luggage and only five minutes. Ask about the next connection if you miss this one.',
      '假设你带着很重的行李，换乘只剩五分钟。问问错过这趟车后还能搭哪一班。',
    ],
  },
  exchange: {
    name: ['Meet an exchange partner', '初次见语伴'],
    prompt: 'What would you like to practice together today?',
    reply:
      'Can we spend ten minutes on English introductions, then switch languages? What would you like to work on?',
    listenFor: [
      'Offer a fair time split, name a topic and return the conversation to your partner. Let the last question sound genuinely open.',
      '提议一个公平的时间分配，给出话题，把发言机会交给语伴。最后一句要真诚地征求对方意见。',
    ],
    followUp: 'Could you correct me only when the meaning is unclear?',
    followReply:
      'Of course. Would you like me to write the corrections down at the end?',
    change: [
      'Your partner has just five minutes. Agree on a shorter task and ask how they prefer to receive corrections.',
      '语伴只剩五分钟。商量一个更短的任务，并问清对方偏好的纠错方式。',
    ],
  },
  lesson: {
    name: ['Set a tutoring goal', '给外教课定目标'],
    prompt: 'What should we focus on in our first lesson?',
    reply:
      'I often lose my place during presentations. Could we rehearse the first minute and work on transitions?',
    listenFor: [
      'Describe a recurring difficulty, then request an activity your teacher can run immediately. Stress “first minute” to set the scope.',
      '说清反复遇到的困难，再提出老师现在就能带你做的活动。重读 first minute 限定练习范围。',
    ],
    followUp: 'What usually happens when you lose your place?',
    followReply:
      'I repeat the last line. I’d like a phrase that helps me move to the next point.',
    change: [
      'Switch to a telephone interview. Ask the teacher to interrupt once and leave time at the end for a second attempt.',
      '换成电话面试。请老师在中间打断一次，并为第二次尝试留出时间。',
    ],
  },
  idiom: {
    name: ['Use a phrase in context', '把短语用进对话'],
    prompt: 'Our picnic is on Sunday. Do we need to decide on a time now?',
    reply:
      'Let’s play it by ear. The weather could change, so I’ll call you on Saturday.',
    listenFor: [
      'Connect the expression to a reason and a clear next step. Even a listener unfamiliar with the idiom should understand the plan.',
      '表达后面接一个原因和明确的下一步。即使听者不熟悉这个习语，也应该能明白计划。',
    ],
    followUp: 'What does “play it by ear” mean here?',
    followReply:
      'It means we can decide later, once we know what the weather will be like.',
    change: [
      'Use the expression to plan dinner after a concert. Replace it with plain English on your second attempt.',
      '用同一个表达安排音乐会后的晚饭。第二次换成直白的英语来表达。',
    ],
  },
  airport: {
    name: ['Report a missing bag', '报告行李遗失'],
    prompt: 'Could you describe the bag you’re looking for?',
    reply:
      'It’s a small navy suitcase with a bright yellow ribbon on the handle.',
    listenFor: [
      'Start with size and color. Finish with a detail that separates your bag from a row of similar cases. Keep “yellow ribbon” together.',
      '先说大小和颜色。最后补一个能和类似箱子区分开的细节。把 yellow ribbon 放在一个意群里。',
    ],
    followUp: 'Where should we send it if we find it tonight?',
    followReply:
      'Please leave it at the hotel desk. Can you call before the driver arrives?',
    change: [
      'Describe a backpack without a ribbon. Add a feature on the inside and ask when to check back.',
      '改成一个没有丝带的背包。说一个内部特征，再问何时可以查询进展。',
    ],
  },
  directions: {
    name: ['Explain a walking route', '给行人指路'],
    prompt: 'How can I get to the museum from here?',
    reply:
      'Walk past the bank and turn left at the bridge. The museum is on your right, opposite the park.',
    listenFor: [
      'Choose two landmarks that are easy to spot. Listen for a pause after the turn and check whether the last direction refers to the building or the walker.',
      '选择两个明显的地标。转弯之后稍停，检查最后的方向是否清楚地说明了建筑物的位置。',
    ],
    followUp: 'Is there a route without steps?',
    followReply:
      'Yes. Keep going past the bridge and use the ramp by the main entrance.',
    change: [
      'Give directions from a station you know. Offer a second route if the nearest entrance is closed.',
      '从熟悉的车站开始指路。假设最近的入口关闭，再说一条替代路线。',
    ],
  },
} satisfies Record<string, Scene>;

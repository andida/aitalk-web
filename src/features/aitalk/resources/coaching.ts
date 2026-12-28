import type { Pair, scenes } from './scenarios';

type Revision = { before: string; after: string; reason: Pair };
export const edits: Record<keyof typeof scenes, Revision> = {
  booking: {
    before: 'Maybe something different?',
    after: 'Could we keep the booking but move inside after eight?',
    reason: [
      'A vague request could change the time, location or even the date. “Keep the booking” protects the part you want to preserve. Give the host a small range to search. If you need a table by a particular time, replace “after eight” with “between eight and eight thirty.”',
      '含糊的请求可能让人误改时间、地点甚至日期。先说 keep the booking 保住原预订，再给店员一个可查找的时间范围。有时间限制时，可以把八点以后换成八点到八点半之间。',
    ],
  },
  numbers: {
    before: 'No, fifteen.',
    after: 'Fifteen copies, one five. Could you read the quantity back?',
    reason: [
      'Repeating a number more loudly may leave the same ambiguity. Break it into digits and supply the unit. When you listen again, check that the last sound in “fifteen” is still audible before “copies.” Try the same repair with thirteen and thirty, then add a price per copy.',
      '提高音量未必能消除歧义。拆开读数字，再带上单位。回听时注意 copies 前的 fifteen 尾音是否清楚。再换成十三和三十，最后加上每份的价格。',
    ],
  },
  interview: {
    before: 'We made the survey better.',
    after:
      'After three people quit halfway, I cut the survey from twelve questions to five.',
    reason: [
      '“Better” hides both the evidence and your role. Start with one observation, name what you personally changed and stop there if the outcome is unknown. A likely follow-up is how you picked the remaining questions. Prepare a reason for keeping one and dropping another.',
      '更好这个词掩盖了证据和你的贡献。先说一项观察，再说明个人改动，结果未知就不要编造。面试官可能会问如何筛选问题，提前准备一个保留和一个删去的理由。',
    ],
  },
  lunch: {
    before: 'I eat noodles.',
    after:
      'Most Fridays we share noodles at the market. What do you usually order there?',
    reason: [
      'A single food name gives the other person little to build on. A time and a place offer two easy directions for a reply. If your colleague has never been to the market, turn the question into an invitation and suggest a day that works for you.',
      '只说食物名很难接话。加入时间和地点，对方就有两个方向可以回应。若同事没去过市场，把问题改成邀请，并提出你方便的日期。',
    ],
  },
  hotel: {
    before: 'My room is terrible.',
    after: 'The lift wakes me up at night. Is there a room away from it?',
    reason: [
      'A specific source of noise helps the receptionist choose a room. A higher floor might still be next to the same lift. Ask for a location that solves the problem, then check whether changing rooms affects the price before accepting a new key.',
      '说明噪声来源能帮助前台挑选房间。高楼层也可能靠近电梯。提出能解决问题的位置要求，接过新钥匙前确认换房会不会影响价格。',
    ],
  },
  meeting: {
    before: 'It should be fine.',
    after: 'If I get approval by three, I can send the file by four.',
    reason: [
      'The revised update names the dependency and makes a promise only for the part you control. Follow it with a fallback. Who will you contact at three if approval is missing? Practice a version for a manager who has time for just one sentence.',
      '新版说清了前提，只对可控部分作承诺。接着补一个备用方案。如果三点仍没批准，要联系谁？再给只能听一句话的主管准备一个简短版本。',
    ],
  },
  debate: {
    before: 'Everyone wants longer hours.',
    after: 'A later closing time could help students who work on Saturdays.',
    reason: [
      'A claim about everyone is easy to challenge. Name the group you have in mind and use “could” to leave room for uncertainty. If asked for evidence, suggest tracking evening visits during a short trial. Explain what result would make you change your position.',
      '说所有人都需要容易受到质疑。点出受益群体，用 could 保留不确定性。需要证据时，可以建议试行一段时间并统计晚间到访量。再说明怎样的结果会让你改变立场。',
    ],
  },
  coffee: {
    before: 'I want the other one.',
    after: 'Could I switch just the latte to black coffee and keep the tea?',
    reason: [
      'With two drinks in an order, “the other one” can refer to either cup. Identify both the change and the item that stays the same. Repeat the final order as the person at the counter might say it, then correct one deliberate mistake about the size.',
      '有两杯饮品时，另一杯可能指向任意一杯。说清哪杯改变、哪杯保留。模仿店员复述最终订单，再纠正一次故意说错的杯型。',
    ],
  },
  feedback: {
    before: 'Is my English good?',
    after:
      'Which line in my introduction sounds too formal for a new teammate?',
    reason: [
      'A broad question invites reassurance. A short excerpt, a named listener and one concern give the reviewer a decision to make. After the answer, paraphrase what you understood and offer a revision. See whether the reviewer hears the change you intended.',
      '笼统的问题容易换来安慰。给出短文本、具体听众和一项担忧，点评者更容易判断。收到反馈后，复述你的理解并给出修改版，检查对方能否听出你想改变的地方。',
    ],
  },
  station: {
    before: 'Will I make it?',
    after:
      'I arrive on platform two at nine. Can I reach platform six in five minutes?',
    reason: [
      'The useful details are your starting point, destination and available time. Repeat the platform numbers in the same order on your second attempt. If stairs are a problem, ask about the step-free route and listen for whether the walking time changes.',
      '把起点、终点和剩余时间说清楚。第二次按同样顺序复述站台编号。如果爬楼不方便，询问无障碍路线，并留意步行时间是否改变。',
    ],
  },
  exchange: {
    before: 'Correct everything I say.',
    after: 'Could you note two phrases and tell me about them after my turn?',
    reason: [
      'An interruption after every word can make a short exchange hard to sustain. Agree on a number and a moment for corrections. Ask whether your partner would like the same arrangement in return. Practice accepting a different preference without abandoning the time limit.',
      '每个词都被打断很难继续交流。先约定纠错数量与时机，再问语伴是否希望得到同样的帮助。练习接受对方不同的偏好，同时守住时间安排。',
    ],
  },
  lesson: {
    before: 'I need better business English.',
    after:
      'Could we practice moving from the sales chart to my recommendation in two sentences?',
    reason: [
      'A tutor can now hear the exact skill you want to develop. Bring one imaginary sales figure and an action you would recommend. Try the transition once with a written link such as “That brings us to…” and once with only the chart in front of you.',
      '老师现在能判断你具体想练什么。准备一项虚构销售数据和一条行动建议。先借助 That brings us to… 等衔接语试一次，再只看图表试一次。',
    ],
  },
  idiom: {
    before: 'Let’s play it by ear.',
    after:
      'Let’s play it by ear until Saturday morning. I’ll check the forecast and call you.',
    reason: [
      'The idiom communicates flexibility but leaves the next move unclear. Add a deadline and an owner. Now imagine that a friend needs to book a train today. Replace the idiom with a firm commitment and notice how the choice depends on the other person’s plans.',
      '习语传达了灵活性，但下一步并不清楚。补上时间和负责人。再想象朋友今天必须订火车票，把习语换成明确的承诺，体会对方计划如何影响说法。',
    ],
  },
  airport: {
    before: 'I lost a blue bag.',
    after:
      'My navy carry-on has a yellow ribbon and a cracked wheel on the left.',
    reason: [
      'A color alone may match several bags on the belt. Mention a feature someone can check from a distance and another they can inspect up close. If the agent brings the wrong case, acknowledge the matching color, then point out the missing ribbon politely.',
      '传送带上可能有多件同色行李。说一个远处能看到的标记，再加一个近看可确认的特征。工作人员拿错时，先肯定颜色相同，再礼貌指出少了丝带。',
    ],
  },
  directions: {
    before: 'Go that way and turn over there.',
    after: 'Walk past the bank, then turn left just before the bridge.',
    reason: [
      'A listener on the phone cannot see a pointing hand. Name a landmark before each turn and distinguish “before” from “after.” Ask the listener to describe what they expect to see next. A quick correction now can save a long walk in the wrong direction.',
      '电话那头看不到手势。每次转弯前给出地标，区分之前和之后。让对方说出预期看到的下一处标志，及时纠正可以避免走远。',
    ],
  },
};

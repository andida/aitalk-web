import type { TopicExercise } from '../types';

// Only curated learner copy reaches the cards or the opening message.
// Database instructions stay in the tutor context.
const themes = [
  {
    key: 'food',
    en: 'Food',
    zh: '美食',
    pattern: /餐|食|厨|烹|菜|food|cook|restaurant|meal/i,
    question: 'What dish would you like to make, and what do you need?',
    hint: '说说想做的一道菜和需要的食材。',
  },
  {
    key: 'travel',
    en: 'Travel',
    zh: '旅行',
    pattern: /假|旅|酒店|飞机|机场|trip|holiday|travel|hotel|flight/i,
    question: 'Where would you like to go on your next holiday?',
    hint: '介绍下次旅行的目的地和安排。',
  },
  {
    key: 'work',
    en: 'Work',
    zh: '工作',
    pattern: /会议|职|面试|工作|work|office|meeting|interview/i,
    question: 'What are you working on this week?',
    hint: '简短介绍你这周的工作安排。',
  },
  {
    key: 'hobbies',
    en: 'Leisure',
    zh: '休闲',
    pattern:
      /爱好|阅读|电影|音乐|运动|徒步|书|sport|hik|hobb|read|movie|music/i,
    question: 'What do you enjoy doing in your free time?',
    hint: '聊聊休闲活动和个人喜好。',
  },
  {
    key: 'daily',
    en: 'Everyday',
    zh: '日常',
    pattern: /.*/,
    question: 'What would you like to share about this topic?',
    hint: '分享一段生活经历，再问导师一个问题。',
  },
];
const openings: Record<string, string> = {
  食品制作: 'What is a dish you enjoy cooking?',
  假期安排: 'What are you planning for your next holiday?',
  运动习惯: 'How do you stay active during the week?',
  邀请会议: 'When would you like to schedule our meeting?',
  我们去徒步旅行吧: 'Where would you like to go hiking this weekend?',
  天气状况: 'What is the weather like where you are today?',
  阅读推荐: 'What book would you recommend to a friend?',
};
const hints: Record<string, string> = {
  食品制作: '介绍你喜欢做的一道菜。',
  假期安排: '聊聊下一个假期的计划。',
  运动习惯: '分享一周里的运动安排。',
  邀请会议: '邀请对方开会，商量合适的时间。',
  我们去徒步旅行吧: '和导师一起选择周末徒步的地点。',
  天气状况: '描述你所在城市今天的天气。',
  阅读推荐: '给朋友推荐一本书，并说说原因。',
};
const starters: Record<string, string> = {
  zh: '关于这个话题，你想分享什么？',
  ja: 'この話題について、どんな経験がありますか？',
  ko: '이 주제에 대해 어떤 경험이 있나요?',
  fr: 'Que voudrais-tu partager sur ce sujet ?',
  es: '¿Qué te gustaría contar sobre este tema?',
  de: 'Was möchtest du zu diesem Thema erzählen?',
  it: 'Cosa vorresti raccontare su questo argomento?',
  pt: 'O que gostaria de contar sobre este assunto?',
  vi: 'Bạn muốn chia sẻ gì về chủ đề này?',
};
export function topicCard(
  topic: TopicExercise,
  locale: string,
  speechLocale?: string | null
) {
  const title =
    topic.title?.trim() ||
    topic.name?.trim() ||
    (locale === 'zh' ? '话题' : 'Topic') + ' ' + topic.id;
  const theme = themes.find((t) => t.pattern.test(title))!;
  const lang = speechLocale?.split(/[-_]/)[0].toLowerCase() || 'en';
  const question =
    lang === 'en'
      ? Object.hasOwn(openings, title)
        ? openings[title]
        : theme.question
      : starters[lang] || title + '?';
  return {
    id: topic.id,
    title,
    group: theme.key,
    category: locale === 'zh' ? theme.zh : theme.en,
    description:
      locale === 'zh'
        ? Object.hasOwn(hints, title)
          ? hints[title]
          : theme.hint
        : question,
    question,
  };
}
export type TopicCardData = ReturnType<typeof topicCard>;

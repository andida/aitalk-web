// Used by the middleware and sitemap too. Keep lesson data out of this module.
export const toolLinks = {
  'english-level-test': ['English Level Test', '英语水平测试'],
  'english-vocabulary-test': ['English Vocabulary Test', '英语词汇测试'],
  'english-grammar-test': ['English Grammar Test', '英语语法测试'],
  'english-listening-test': ['English Listening Test', '英语听力测试'],
  'english-speaking-test': ['English Speaking Test', '英语口语测试'],
  'english-pronunciation-test': ['English Pronunciation Test', '英语发音测试'],
  'english-shadowing-practice': ['English Shadowing Practice', '英语跟读练习'],
  'speaking-time-calculator': ['Speaking Time Calculator', '演讲时长计算器'],
} as const;
export const compareLinks = {
  'best-ai-english-speaking-apps': [
    'Best AI English Speaking Apps',
    'AI 英语口语软件推荐',
  ],
  'speak-vs-aitalk': ['Speak vs AITalk', 'Speak 与 AITalk 对比'],
  'elsa-speak-alternative': ['ELSA Speak Alternative', 'ELSA Speak 替代方案'],
  'talkpal-alternative': ['Talkpal Alternative', 'Talkpal 替代方案'],
  'duolingo-alternative': ['Duolingo Alternative', '多邻国替代方案'],
  'praktika-alternative': ['Praktika Alternative', 'Praktika 替代方案'],
  'loora-alternative': ['Loora Alternative', 'Loora 替代方案'],
  'chatgpt-vs-aitalk': ['ChatGPT vs AITalk', 'ChatGPT 与 AITalk 对比'],
  'babbel-alternative': ['Babbel Alternative', 'Babbel 替代方案'],
  'busuu-alternative': ['Busuu Alternative', 'Busuu 替代方案'],
  'pimsleur-alternative': ['Pimsleur Alternative', 'Pimsleur 替代方案'],
  'hellotalk-alternative': ['HelloTalk Alternative', 'HelloTalk 替代方案'],
  'cambly-alternative': ['Cambly Alternative', 'Cambly 替代方案'],
  'memrise-alternative': ['Memrise Alternative', 'Memrise 替代方案'],
  'tooter-vs-aitalk': ['Tooter vs AITalk', 'Tooter 与 AITalk 对比'],
} as const;
export type ToolSlug = keyof typeof toolLinks;
export type ComparisonSlug = keyof typeof compareLinks;
export const resources = { tools: toolLinks, compare: compareLinks };
export type Section = keyof typeof resources;
export const headings = {
  tools: ['Free English Tools', '免费英语工具'],
  compare: ['English App Comparisons', '英语学习软件对比'],
} as const;
export const resourcePages = Object.entries(resources).flatMap(
  ([group, links]) => [
    '/' + group,
    ...Object.keys(links).map((key) => '/' + group + '/' + key),
  ]
);

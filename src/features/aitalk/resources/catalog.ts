import { notFound } from 'next/navigation';

import {
  compareLinks,
  headings,
  toolLinks,
  type Section,
  type ToolSlug,
} from '../lib/resource-links';
import { guides, roundup } from './guides';
import { scenes, type Pair } from './scenarios';
import { tools } from './tools';

type Entry = {
  section: Section;
  slug?: string;
  keyword: string;
  theme: string;
  intro: string;
  path: string;
};
export function resolve(
  section: Section,
  slug: string | undefined,
  zh: boolean
): Entry {
  const l = zh ? 1 : 0;
  const entry = (names: Pair, themes: Pair, intros: Pair) => ({
    section,
    slug,
    keyword: names[l],
    theme: themes[l],
    intro: intros[l],
    path: '/' + section + (slug ? '/' + slug : ''),
  });
  if (!slug)
    return section === 'tools'
      ? entry(
          headings.tools,
          ['8 Ways to Practice', '八项自测与练习'],
          [
            'Take a short quiz, record a spoken answer or time a presentation. Start any of these eight activities without an account.',
            '从八个免费英语工具中选择一项，做小测验、录音练口语，或估算演讲时长。打开即可练习，无需注册账号。',
          ]
        )
      : entry(
          headings.compare,
          ['15 Speaking Guides', '十五份口语指南'],
          [
            'Explore fourteen alternatives and one selection guide. Compare speaking routines with free sample conversations before you decide.',
            '浏览十四份产品对比和一份选型指南。先试免费英语对话，再按练习场景和反馈方式挑选合适的软件。',
          ]
        );
  if (section === 'tools') {
    if (!Object.hasOwn(tools, slug)) notFound();
    const key = slug as ToolSlug,
      t = tools[key];
    return entry(toolLinks[key], t.theme, t.intro);
  }
  if (slug === roundup)
    return entry(
      compareLinks[roundup],
      ['A Hands-On Guide', '按场景选择'],
      [
        'Choose an AI tutor by the kind of feedback you need. Compare seven apps and try a free directions roleplay without an account.',
        '按反馈方式和使用场景比较七款英语口语应用。通过一段免费的问路对话，找到适合自己开口练习的工具。',
      ]
    );
  if (!Object.hasOwn(guides, slug)) notFound();
  const key = slug as keyof typeof guides,
    g = guides[key];
  return entry(compareLinks[key], g.theme, [
    `Compare practice styles and try ${g.focus[0]} in a free two-turn English roleplay. No login needed.`,
    `比较练习方式和反馈，免费体验「${scenes[g.scene].name[1]}」两轮英语对话。无需登录即可录音回听，看看哪种方式更适合你。`,
  ]);
}
export function meta(e: Entry, zh: boolean) {
  return {
    title: e.keyword + ' | ' + e.theme,
    description: e.keyword + (zh ? '。' : ' — ') + e.intro,
    keywords: e.keyword,
    canonicalUrl: e.path,
  };
}

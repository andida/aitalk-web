import { Link } from '@/core/i18n/navigation';

import type { ToolSlug } from '../lib/resource-links';
import { GuidedPractice } from '../ui/guided-practice';
import { PracticeFAQ } from '../ui/practice-notes';
import { clock, estimate } from './measure';
import { quizzes, type QuizItem } from './questions';
import { body, card, heading, inline, Script, Steps } from './reading';
import { shadowing, speaking, tools } from './tools';
import { Calculator, Quiz, Rehearsal } from './workbench';

type Props = { id: ToolSlug; zh: boolean; keyword: string };
export function Exercise({ id, zh }: Props) {
  if (id === 'speaking-time-calculator') return <Calculator zh={zh} />;
  if (id === 'english-speaking-test') {
    const l = zh ? 1 : 0;
    return (
      <GuidedPractice
        zh={zh}
        tasks={speaking.map((s) => ({
          label: s.name[l],
          question: s.prompt,
          seconds: 45,
          sample: s.reply,
          tip: s.listenFor[l],
          hint: zh
            ? '直接回答，再加一个细节。可以只计时，无需麦克风。'
            : 'Give one answer and one detail. Use Timer only to skip the microphone.',
          checks: zh
            ? ['直接回答了问题。', '补充了具体细节或理由。', '在 45 秒内说完。']
            : [
                'I answered the question directly.',
                'I added a specific reason or detail.',
                'I finished within 45 seconds.',
              ],
        }))}
      />
    );
  }
  if (id === 'english-shadowing-practice')
    return <Rehearsal mode="shadowing" zh={zh} rounds={shadowing} />;
  return (
    <>
      <Quiz
        zh={zh}
        items={quizzes[id]}
        level={id === 'english-level-test'}
        pronunciation={id === 'english-pronunciation-test'}
      />
      <label className="mt-5 block text-sm font-medium">
        {zh
          ? '复习笔记（选填，仅保留在当前页面）'
          : 'Study notes (optional, this page only)'}
        <textarea
          className="mt-2 block w-full rounded-xl border border-zinc-300 bg-transparent p-3 text-base dark:border-zinc-600"
          rows={2}
          placeholder={
            zh
              ? '记下想复习的表达，试着造一个新句子…'
              : 'Save a tricky phrase here and try a sentence of your own…'
          }
        />
      </label>
    </>
  );
}
function Key({
  items,
  zh,
  keyword,
}: {
  items: QuizItem[];
  zh: boolean;
  keyword: string;
}) {
  return (
    <section>
      <h2 className={heading}>
        {keyword}
        {zh ? '答案与解析' : ' answer key'}
      </h2>
      <p className={body}>
        {zh
          ? '先独立完成练习，再逐题展开。用纸盖住选项，读题后试着自己补出答案。听力题可以把原文读给同伴听，请对方复述。'
          : 'Finish your first attempt before opening the answers. Read a prompt, cover the options and supply the missing word or detail from memory. For an audio question, try reading the transcript to a partner and ask them to repeat the key information.'}
      </p>
      <div className="mt-5 divide-y divide-zinc-300 dark:divide-white/15">
        {items.map((q, i) => (
          <details key={q.prompt} className="py-4">
            <summary className="cursor-pointer font-semibold">
              <span className="mr-3 text-emerald-700 tabular-nums dark:text-emerald-300">
                {String(i + 1).padStart(2, '0')}
              </span>
              <span lang="en">{q.prompt}</span>
            </summary>
            {q.audio && (
              <blockquote
                lang="en"
                className="my-3 border-l-2 border-emerald-600 pl-4"
              >
                {q.audio}
              </blockquote>
            )}
            <p className="my-3 text-sm" lang="en">
              {q.choices.join('　/　')}
            </p>
            <p className={body}>
              <strong lang="en">{q.choices[q.correct]}</strong> ·{' '}
              {q.reason[zh ? 1 : 0]}
            </p>
          </details>
        ))}
      </div>
    </section>
  );
}
const rates = [100, 130, 160];
function Timing({ zh }: { zh: boolean }) {
  const rows = zh
    ? [
        [
          '一分钟自我介绍',
          '以每分钟 120 词为例，保留 5 秒停顿后只剩约 110 词。开场说姓名和当前目标，接着用一个真实例子说明你能做什么。最后一句留给对方提问。',
        ],
        [
          '三分钟演讲',
          '如果按每分钟 130 词朗读，另留 30 秒展示图表，讲稿约能放 325 词。标记图表出现的位置，明确观众需要先看哪里，再继续解释。',
        ],
        [
          '五分钟提案',
          '按每分钟 140 词估算，留 45 秒做演示，讲稿最多约 595 词。把产品演示单独计时，先试一次最慢的操作流程，避免关键结论被挤掉。',
        ],
        [
          '十分钟报告',
          '以每分钟 120 词为例，预留两分钟答疑，正文约 960 词。把引言、两段证据和总结分开计时。压缩超时段落时优先删除重复例子。',
        ],
      ]
    : [
        [
          'One-minute introduction',
          'At 120 WPM, five seconds for a breath and a handover leave about 110 words. Start with your name and current goal. Give one example of what you can do. Leave the listener a clear invitation to ask a question.',
        ],
        [
          'Three-minute speech',
          'At 130 WPM with thirty seconds for a chart, budget about 325 words. Mark the moment the chart appears. Tell the audience where to look, wait while they read and then explain the one change you want them to remember.',
        ],
        [
          'Five-minute pitch',
          'At 140 WPM, a 45-second silent demonstration leaves room for about 595 words. Time the slowest version of the demo separately. If the pitch still runs long, shorten the setup so the audience hears your recommendation before the cutoff.',
        ],
        [
          'Ten-minute talk',
          'At 120 WPM, setting aside two minutes for questions leaves about 960 words. Time the introduction, two pieces of evidence and conclusion separately. Remove duplicate examples from whichever section runs over its share of the available time.',
        ],
      ];
  return (
    <>
      <section>
        <h2 className={heading}>
          {zh
            ? '英文讲稿词数与时长对照'
            : 'Words to minutes at three speaking rates'}
        </h2>
        <p className={body}>
          {zh
            ? '表格按分钟和秒展示，未加额外停顿。三个速度只用于演算，请按自己的实际朗读速度调整。'
            : 'Read each cell as minutes and seconds with no added silence. These three rates are examples for planning. Measure your own delivery before settling on a final word count.'}
        </p>
        <table className="mt-5 w-full text-center text-sm tabular-nums sm:text-base">
          <thead>
            <tr>
              <th className="py-3">{zh ? '词数' : 'Words'}</th>
              {rates.map((r) => (
                <th key={r}>{r} WPM</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[100, 150, 250, 300, 500, 750, 1000, 1500].map((n) => (
              <tr
                key={n}
                className="border-t border-zinc-300 dark:border-white/15"
              >
                <th scope="row" className="py-3">
                  {n}
                </th>
                {rates.map((r) => (
                  <td key={r}>{clock(estimate(n, r, 0)!)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section>
        <h2 className={heading}>
          {zh
            ? '如何从限时倒推词数'
            : 'How many words will fit in your time slot?'}
        </h2>
        <p className={body}>
          {zh
            ? '可用秒数减去额外停顿，除以 60，再乘以语速。向下取整得到词数上限。现场活动还应多留一些缓冲。'
            : 'Subtract planned pauses from the available seconds. Divide by sixty, multiply by your measured WPM and round down. Treat this as a ceiling and leave a little more space for a live audience.'}
        </p>
        <Steps rows={rows} />
      </section>
    </>
  );
}
export function ToolNotes({ id, zh, keyword }: Props) {
  const t = tools[id],
    l = zh ? 1 : 0,
    calc = id === 'speaking-time-calculator';
  const items = id in quizzes ? quizzes[id as keyof typeof quizzes] : null;
  const aloud =
    id === 'english-speaking-test' || id === 'english-shadowing-practice';
  const qa = zh
    ? [
        [t.question[l], t.answer[l]],
        [
          keyword + '需要注册或付费吗？',
          '本页可以直接使用，无需提供邮箱或付款信息。可以多次重试，刷新后本次输入和进度会清空。需要保存学习记录时，请先把要点复制到自己的笔记中。',
        ],
        ...(calc
          ? [
              [
                '为什么排练比估算更长？',
                '难念的人名、数字、引语和临场解释都可能拖慢节奏。将专业术语多的一段单独估算，再和其他段落相加。自然停顿已经计入实测语速时，避免重复添加。',
              ],
              [
                '讲稿超时应该加快语速吗？',
                '先试着删去重复信息。以每分钟 120 词计算，删除 40 词可以腾出约 20 秒。保留关键论点前后的停顿，再向听众试讲。',
              ],
              [
                '可以直接用中文稿吗？',
                '连续汉字无法按英文的分词习惯准确统计。请使用英文讲稿，或先翻译成实际要说的英语，再根据朗读速度估算。',
              ],
            ]
          : [
              [
                '如何准备第二次练习？',
                '第二次只改变一件事。先记下第一次最难的内容，隔天不看答案再试，然后换个情境说出相同意思。重复相同材料时记忆会影响分数，请用新例子检验能否举一反三。',
              ],
              [
                '需要麦克风吗？',
                aloud ||
                items?.some((i) => i.audio) ||
                id === 'english-pronunciation-test'
                  ? '录音回听时才需要授权。录音留在本页，换题会清空。也可直接开口或使用文字。朗读功能依赖设备支持的英语语音，具体音色会有区别。'
                  : '选择题不使用麦克风。愿意开口练习时，可以把正确句子读出来，换一个主语或场景再说一次，用自己的话解释为什么这样表达。',
              ],
              [
                '如何继续做英语对话练习？',
                '挑一道让你犹豫的题，把它改成一个真实问题。先练习简短回答，再补充理由和例子。进入自由对话需要登录，AI 练习受账户额度限制。',
              ],
            ]),
      ]
    : [
        [t.question[l], t.answer[l]],
        [
          'Is the ' + keyword + ' free to use?',
          'Yes. Start here without an email address or payment details. Repeat the activity as often as you like. A refresh clears your input and progress, so copy anything you want to keep into your own study notes.',
        ],
        ...(calc
          ? [
              [
                'Why did my rehearsal take longer?',
                'Names, figures, quotations and spontaneous explanations can slow you down. Estimate technical sections separately, then add their times together. If your measured pace already includes ordinary breaths, count only additional silence in the pause field.',
              ],
              [
                'Should I speed up if my script runs long?',
                'Start by cutting repetition. At 120 WPM, removing forty words saves twenty seconds. Keep the pauses around your key claim and try the shorter version with a listener. Ask what they remember before making another cut.',
              ],
              [
                'Can I paste a script written in Chinese?',
                'A continuous string of Chinese characters cannot be timed reliably with English word boundaries. Use the English version you plan to deliver and calibrate the speaking rate with a short reading from that script.',
              ],
            ]
          : [
              [
                'When should I try the ' + keyword + ' again?',
                'Pick one thing to change before repeating the activity. Come back tomorrow, try the hardest part without a model and put the same idea into a fresh situation. Familiar material can raise a score through memory alone.',
              ],
              [
                'Do I need microphone access?',
                aloud ||
                items?.some((i) => i.audio) ||
                id === 'english-pronunciation-test'
                  ? 'Only recording requires microphone permission. The recording stays on this page and clears with the next prompt. You can also speak aloud or use the written material. Playback of example sentences depends on the English voices available on your device.'
                  : 'The questions work without a microphone. To practice speaking, read a complete answer aloud, change the subject or situation and explain in your own words why the expression still fits.',
              ],
              [
                'How can I use the results in a conversation?',
                'Choose a line you hesitated over and turn it into a real question. Give a short answer, then add a reason and an example. For an open conversation in AITalk, sign in and check your available AI credits.',
              ],
            ]),
      ];
  return (
    <>
      <section>
        <h2 className={heading}>
          {zh ? '如何使用' + keyword : 'How to use the ' + keyword}
        </h2>
        <Steps
          rows={[
            [zh ? '开始前' : 'Before you start', t.method[l]],
            [zh ? '理解结果' : 'Read your result', t.read[l]],
            [zh ? '实际演练' : 'Try it in context', t.apply[l]],
          ]}
        />
      </section>
      {items ? (
        <Key items={items} zh={zh} keyword={keyword} />
      ) : calc ? (
        <>
          <Timing zh={zh} />
          <section className={card}>
            <h2 className={heading}>
              {zh
                ? '演讲时长计算器实算示例'
                : 'Speaking Time Calculator worked example'}
            </h2>
            <Steps
              rows={
                zh
                  ? [
                      [
                        '准备四分钟报告',
                        '你写了 520 个英文词。按每分钟 130 词朗读，正好四分钟。但你计划让观众花 12 秒看图片，切换到演示需要 8 秒，末尾还要留 10 秒供现场反应。输入 30 秒额外停顿后，结果变成 4 分 30 秒。',
                      ],
                      [
                        '压缩到合适的长度',
                        '留给讲稿的时间只有 210 秒，即三分半。乘以每分钟 130 词，最多可以保留 455 词。删掉开头 25 词的背景和 40 词的重复例子，再把新版本粘贴进计算器。',
                      ],
                      [
                        '用实际语速复核',
                        '如果最后一段的 65 词讲了 40 秒，它比预期多花了 10 秒。放慢讲解重要数字是合理的。可以再删掉约 22 词，或把一条补充信息放到答疑环节。',
                      ],
                    ]
                  : [
                      [
                        'Plan a four-minute report',
                        'Your draft contains 520 words. At 130 words per minute that seems to fit exactly. But the audience needs twelve seconds to inspect a photograph, eight seconds for a demonstration to load and ten seconds to react at the end. Enter thirty extra seconds of pauses. The estimate becomes four minutes and thirty seconds.',
                      ],
                      [
                        'Cut the draft to fit',
                        'You have 210 seconds of speaking time left, or three and a half minutes. Multiply that by 130 words per minute for a budget of 455 words. Cut a 25-word introduction and a repeated example of forty words. Paste the shorter draft into the calculator to confirm the new length.',
                      ],
                      [
                        'Check against a rehearsal',
                        'Suppose the last 65 words take forty seconds because you need to read a set of figures slowly. That section takes ten seconds longer than expected. Keep the clear delivery and cut about 22 more words elsewhere, or move a supporting detail into the question period.',
                      ],
                    ]
              }
            />
          </section>
        </>
      ) : (
        <section>
          <h2 className={heading}>
            {keyword}
            {zh ? '示范与变式' : ' models and variations'}
          </h2>
          <div className="space-y-4">
            {(id === 'english-speaking-test' ? speaking : shadowing).map(
              (s) => (
                <Script key={s.prompt} scene={s} zh={zh} />
              )
            )}
          </div>
        </section>
      )}
      {id === 'english-speaking-test' && (
        <section>
          <h2 className={heading}>
            {zh
              ? '英语口语自测如何评分？'
              : 'How to score your free English speaking test'}
          </h2>
          <p className={body}>
            {zh
              ? '用图书馆那一题试试。只说 “Yes, I think so.” 回答了问题。如果在 45 秒内说完，可以勾选切题和时间，共两项。再加一句 “Students who work until five need somewhere quiet to study.” 这就给出了具体理由。重录一次，再检查三项是否都做到了。'
              : 'Take the library question. “Yes, I think so” answers it directly. If you finished within 45 seconds, you can mark two checks for that reply. What is missing? Give a reason someone else could picture. Try “Students who work until five need somewhere quiet to study.” Record both sentences together and check the time again. If you stayed within the limit, you can now mark all three boxes.'}
          </p>
          <p className={body + ' mt-4'}>
            {zh
              ? '两个人都做到六项，练习重点却可能完全不同。每次都超时，就把结论挪到第一句。每次都缺少细节，就补一个人名、数字或例子。九项自查只用来指导下一轮练习。'
              : 'Two people can both finish with six checks and need different practice. If you ran out of time in every round, move your main point to the first sentence. If you always finished early but missed the detail, add a number, a name or a short example. Use your checklist to choose one thing to change on the next attempt.'}
          </p>
          <h3 className="mt-6 mb-3 text-xl font-semibold">
            {zh
              ? '可以用 AI 进行英语口语测试吗？'
              : 'Can I take an English speaking test with AI feedback?'}
          </h3>
          <p className={body}>
            {zh
              ? '免登录口语测试由你自评。想获得针对自己表达的反馈，可以登录并请'
              : 'This free English speaking test is self-assessed. For feedback on your own wording, sign in and ask an '}
            <Link href="/ai-english-tutor" className={inline}>
              {zh ? 'AI 英语外教' : 'AI English tutor'}
            </Link>
            {zh
              ? '听你再说一遍，请它指出哪一句最能说明你的理由。访客录音不会转入对话。想练习接住追问，可以试试'
              : ' to listen to a fresh attempt. Ask which sentence best supports your opinion. Your guest recording stays on this page. To practice answering a follow-up, try an '}
            <Link href="/ai-speaking-partner" className={inline}>
              {zh ? 'AI 英语语伴' : 'AI speaking partner'}
            </Link>
            {zh ? '。' : '.'}
          </p>
        </section>
      )}
      {!calc && (
        <section className={card}>
          <h2 className={heading}>
            {zh ? '从自测到实际应用' : 'A practice plan after your ' + keyword}
          </h2>
          <Steps
            rows={
              zh
                ? [
                    [
                      '今天 · 找出卡点',
                      '写下一句练习中觉得困难的话。标出最迟疑的一个词，回想是意思、发音还是组织句子的时间让你停顿。选最简单的说法把意思讲完整。',
                    ],
                    [
                      '明天 · 改变条件',
                      '不看原题，试着还原场景。换掉地点、人物或日期，用新信息完成一句话。再看示范，比较自己保留了哪些信息，有没有遗漏听者需要的内容。',
                    ],
                    [
                      '一周后 · 检查记忆',
                      '请同伴临时提出一个相关问题，或自己先写一个问题留到下次回答。能否在没有选项和提示的情况下说清意思，比记住答案的位置更能说明进步。',
                    ],
                  ]
                : [
                    [
                      'Today · Find the snag',
                      'Write one complete line that felt difficult. Underline the word where you hesitated and identify what slowed you down. Was it meaning, sound or the time it took to build the sentence? Finish the thought with the simplest language you know.',
                    ],
                    [
                      'Tomorrow · Change the situation',
                      'Reconstruct the situation without opening the original prompt. Change the place, speaker or date and make a sentence with the new information. Now check the example. Which details survived the change and which would a listener still have to ask for?',
                    ],
                    [
                      'Next week · Check recall',
                      'Ask a partner to surprise you with a related question or write one today to answer next week. Listen for a complete message without choices or cues. Remembering the position of an answer is easy. Explaining the idea to another person takes practice.',
                    ],
                  ]
            }
          />
        </section>
      )}
      <PracticeFAQ zh={zh} questions={qa} />
    </>
  );
}

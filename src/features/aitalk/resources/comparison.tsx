import { Link } from '@/core/i18n/navigation';

import { compareLinks, type ComparisonSlug } from '../lib/resource-links';
import { PracticeFAQ } from '../ui/practice-notes';
import { edits } from './coaching';
import { guides, roundup, type Guide } from './guides';
import { body, card, heading, inline, Script, Steps } from './reading';
import { scenes, type Scene } from './scenarios';
import { Rehearsal } from './workbench';

type Props = { id: ComparisonSlug; zh: boolean; keyword: string };
function guide(id: ComparisonSlug) {
  return id === roundup ? null : guides[id];
}
function task(g: Guide | null) {
  return g ? scenes[g.scene] : scenes.directions;
}
export function Trial({ id, zh }: Props) {
  const s = task(guide(id));
  const follow: Scene = {
    ...s,
    name: ['Follow-up', '练习追问'],
    prompt: s.followUp,
    reply: s.followReply,
    listenFor: s.change,
  };
  return <Rehearsal mode="dialogue" rounds={[s, follow]} zh={zh} />;
}
function Source({ g, zh }: { g: Guide; zh: boolean }) {
  return (
    <a
      className={inline}
      target="_blank"
      rel="noopener noreferrer"
      href={g.url}
    >
      {g.brand}
      {zh ? ' 官方介绍' : ' official overview'}
    </a>
  );
}
const shortlist = [
  'speak-vs-aitalk',
  'elsa-speak-alternative',
  'talkpal-alternative',
  'praktika-alternative',
  'loora-alternative',
  'tooter-vs-aitalk',
] as const;
function Shortlist({ zh }: { zh: boolean }) {
  const l = zh ? 1 : 0;
  return (
    <div className="space-y-5">
      <article className={card}>
        <h3 className="mb-2 text-xl font-semibold">AITalk</h3>
        <p className={body}>
          {zh
            ? '适合想从明确任务开始、再过渡到自由对话的学习者。先把指路说清楚，再试试入口关闭时如何解释绕行。'
            : 'Start here if you want a specific task to rehearse before a free conversation. Explain the walking route, then see how you handle a closed entrance.'}
        </p>
      </article>
      {shortlist.map((key) => {
        const g = guides[key];
        return (
          <article className={card} key={key}>
            <h3 className="mb-2 text-xl font-semibold">
              {g.brand} · {scenes[g.scene].name[l]}
            </h3>
            <p className={body}>{g.official[l]}</p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              <Link className={inline} href={'/compare/' + key}>
                {compareLinks[key][l]}
              </Link>
              <Source g={g} zh={zh} />
            </div>
          </article>
        );
      })}
    </div>
  );
}
export function Comparison({ id, zh, keyword }: Props) {
  const g = guide(id),
    s = task(g),
    l = zh ? 1 : 0;
  const focus =
    g?.focus[l] ?? (zh ? '解释步行路线' : 'explaining a walking route');
  const experiment =
    g?.experiment[l] ??
    (zh
      ? '先给两个转弯指令，再加一个容易看见的地标。请听者不看地图复述路线。若对方问在哪里转弯，重新安排地标和方向的顺序。'
      : 'Give two turns and one visible landmark. Ask a listener to repeat the route without a map. If they ask where to turn, change the order of the landmarks and directions.');
  const other = g?.brand ?? (zh ? '另一款产品' : 'another app');
  const edit = edits[g?.scene ?? 'directions'];
  const steps = zh
    ? [
        [
          '第一轮 · 自己组织',
          `本次目标是${focus}。先不开示范，听问题后用自己的话回答。留意从听完问题到说出第一句完整英语用了多久。若中途卡住，可以用短句替代，先完成任务。`,
        ],
        ['第二轮 · 应对追问', experiment],
        [
          '换到' + other,
          `如果能自选话题，沿用上方问题。若只能选择固定课程，找一个接近「${s.name[1]}」的活动。记录是否需要阅读提示、反馈是否告诉你怎么改、能否立即重试。无法练到的项目标为未测试。`,
        ],
        ['隔天 · 验证效果', s.change[l]],
      ]
    : [
        [
          'First turn · Speak unaided',
          `Today’s task is ${focus}. Keep the model closed. Listen to the prompt and notice how long it takes to produce a complete opening sentence. If a word disappears, use a simpler one and finish the task.`,
        ],
        ['Second turn · Adapt', experiment],
        [
          'Repeat with ' + other,
          `Use the same opening if you can choose a topic. Otherwise find the closest activity to “${s.name[0]}.” Note whether you needed a hint, whether the feedback gave you something specific to change and whether you could retry immediately. Mark unavailable tasks as untested.`,
        ],
        ['Next day · Check recall', s.change[l]],
      ];
  const first = g
    ? [g.question[l], g.answer[l]]
    : zh
      ? [
          '初学者如何缩小选择范围？',
          '先挑能让自己完整说出第一句的工具，再看是否能撤掉提示重复练习。用菜单点单、给人指路或介绍日常习惯等熟悉场景开始。',
        ]
      : [
          'How should a beginner narrow the list?',
          'Start with a tool that helps you finish a first sentence. Then see whether you can remove the hints and repeat the task. Ordering a drink, giving directions and describing a routine all make useful first topics.',
        ];
  const qa = zh
    ? [
        first,
        [
          g
            ? '已经在用' + other + '，需要换到 AITalk 吗？'
            : '应该同时使用几款软件？',
          g
            ? `如果现有安排已经能帮你${focus}，可以继续使用。只有发现具体困难时再补充其他练习。可以把「${s.name[1]}」作为一项单独任务，观察换一种方式能否减少对提示的依赖。`
            : '先选两款做一次对照，之后保留一款作为常用练习。另一款只用于解决明确问题，比如纠正某组发音或补充特定旅行场景。',
        ],
        [
          '免登录体验会根据我的声音回答吗？',
          '本页使用预设问题和追问，方便你反复比较同一任务。录音只供本页回放，换题时清除。自评勾选由你完成。浏览器语音不可用时，可以读题后直接说。',
        ],
        [
          '免费练习和付费功能如何区分？',
          '本页两轮试练可以免费重复使用。进入 AITalk 的 AI 自由对话需要登录并使用账户额度。其他产品的免费条件、支持语言和功能可能因地区或计划不同，请在订阅前查看官方说明。',
        ],
        [
          '如何判断练习是否有效？',
          `第一天记录哪一步需要帮助。隔天换一个细节，不看范例再试「${s.name[1]}」。如果能主动回应变化，并且对方听懂了接下来要做什么，就记下这个进步。`,
        ],
      ]
    : [
        first,
        [
          g
            ? 'Should I leave ' + other + ' for AITalk?'
            : 'How many apps should I use?',
          g
            ? `Keep your current routine if it already helps with ${focus}. Add a second tool only for a specific gap. Try “${s.name[0]}” on its own and see whether a different format reduces your reliance on cues.`
            : 'Compare two apps once, then keep one as your regular practice space. Use the second for a particular problem like hearing a sound contrast or rehearsing a travel situation you cannot find elsewhere.',
        ],
        [
          'Does this guest conversation respond to my voice?',
          'The prompt and follow-up are scripted so you can compare attempts on the same task. Recordings stay on this page for replay and clear when you move on. You mark the checks yourself. If a browser voice is unavailable, read the prompt and answer aloud.',
        ],
        [
          'What can I try before paying?',
          'Repeat both turns here for free. Live AI conversation in AITalk requires sign-in and uses account credits. Other products may vary by region, language or plan. Check the official details for your device before taking out a subscription.',
        ],
        [
          'How can I tell whether practice worked?',
          `Write down the step that required help today. Tomorrow change one detail and try “${s.name[0]}” without a model. Look for a reply that addresses the change and leaves a listener clear about what to do next.`,
        ],
      ];
  return (
    <>
      <section>
        <h2 className={heading}>
          {keyword}
          {zh ? '怎么选' : ' at a glance'}
        </h2>
        {g ? (
          <>
            <p className="mb-5 text-xl leading-relaxed">{g.trade[l]}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <article className={card}>
                <h3 className="text-xl font-semibold">{g.brand}</h3>
                <p className={body + ' my-3'}>{g.official[l]}</p>
                <Source g={g} zh={zh} />
              </article>
              <article className={card}>
                <h3 className="text-xl font-semibold">AITalk</h3>
                <p className={body + ' my-3'}>
                  {zh
                    ? `在「${s.name[1]}」里，先自己说，再听示范、回听录音和检查细节。两轮都可以重练。登录后可使用课程和 AI 自由对话，练习没有预设答案的追问。`
                    : `In “${s.name[0]},” speak first, then listen to a model, replay your attempt and check the details. Both turns are repeatable. Sign in for lessons and AI free talk when you are ready for an unscripted follow-up.`}
                </p>
                <Link className={inline} href="/free">
                  {zh ? 'AITalk 免费练习说明' : 'AITalk free practice options'}
                </Link>
              </article>
            </div>
          </>
        ) : (
          <Shortlist zh={zh} />
        )}
        <p className="mt-5 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          {zh
            ? 'AITalk 产品团队撰写 · 2026-12-28。产品介绍依据所链接的官方资料。练习与选择建议由我们设计，未进行独立评分或付费排名。'
            : 'Written by the AITalk team · December 28, 2026. Product descriptions draw on the linked official materials. Exercises and recommendations are our own. We do not assign independent ratings or sell rankings.'}
        </p>
      </section>
      <section>
        <h2 className={heading}>
          {zh ? '用同一个任务做对照' : 'Compare with one task in both apps'}
        </h2>
        <Steps rows={steps} />
      </section>
      <section>
        <h2 className={heading}>
          {zh
            ? '对话示范与回听重点'
            : 'Sample conversation and listening notes'}
        </h2>
        <Script scene={s} zh={zh} />
        <article className="mt-5 rounded-3xl bg-emerald-50 p-6 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-50">
          <h3 className="text-xl font-semibold">
            {zh ? '一句话怎么改' : 'One sentence to improve'}
          </h3>
          <p className="my-3" lang="en">
            “{edit.before}”
          </p>
          <p className="mb-3 text-lg font-medium" lang="en">
            → “{edit.after}”
          </p>
          <p className="leading-7">{edit.reason[l]}</p>
        </article>
      </section>
      <section>
        <h2 className={heading}>
          {keyword}
          {zh ? '试练记录' : ' practice checklist'}
        </h2>
        <p className={body}>
          {zh
            ? `围绕「${focus}」，给自己留三条具体记录。每项写下独立完成、需要提示或暂未完成。先比较自己说出的句子，再决定哪个产品值得继续用。`
            : `For ${focus}, keep three short notes. Mark each task as independent, completed with a cue or unfinished. Compare the lines you actually produced before deciding which service earns a spot in your weekly routine.`}
        </p>
        <Steps
          rows={
            zh
              ? [
                  [
                    '能否说出第一句',
                    '记下开口时最先说的几个词。若开头总在重复问题，试着直接给出答案，再补原因。比较哪一种练习让你在下一次少看一行文字。',
                  ],
                  [
                    '能否根据反馈修改',
                    '挑一条能立刻执行的建议。先说原句，再说修改后的版本。请听者指出变化的地方。具体的一处改动比笼统的好坏评价更容易复练。',
                  ],
                  [
                    '能否继续对话',
                    `听到 “${s.followUp}” 时，原来的答案还有哪些信息可用？加一句回应新情况的话，避免把第一轮内容从头重复一遍。`,
                  ],
                ]
              : [
                  [
                    'Starting a reply',
                    'Write the first few words you said. If you spent the opening repeating the question, lead with your answer next time and add the reason afterward. Which practice format helped you look at one fewer written cue?',
                  ],
                  [
                    'Using feedback',
                    'Find one correction you can apply immediately. Say the original sentence and the revision back to back. Ask a listener what changed. A specific difference that you can repeat tomorrow is more useful than a general impression of how well you did.',
                  ],
                  [
                    'Keeping the exchange going',
                    `When you hear “${s.followUp}” which parts of your original answer still apply? Give one sentence that handles the new information. Listen for the moment you started repeating the first answer instead of moving the conversation forward.`,
                  ],
                ]
          }
        />
      </section>
      <PracticeFAQ zh={zh} questions={qa} />
    </>
  );
}

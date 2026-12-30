import { Link } from '@/core/i18n/navigation';

import { StructuredData } from './structured-data';

export function PracticeFAQ({
  zh,
  questions,
}: {
  zh: boolean;
  questions: string[][];
}) {
  return (
    <section>
      <StructuredData
        data={{
          '@type': 'FAQPage',
          inLanguage: zh ? 'zh' : 'en',
          mainEntity: questions.map(([name, text]) => ({
            '@type': 'Question',
            name,
            acceptedAnswer: { '@type': 'Answer', text },
          })),
        }}
      />
      <h2 className="mb-4 text-2xl font-semibold tracking-tight sm:text-3xl">
        {zh ? '常见问题' : 'Frequently asked questions'}
      </h2>
      {questions.map(([q, a]) => (
        <details
          key={q}
          className="border-b border-zinc-300 py-4 dark:border-white/20"
        >
          <summary className="cursor-pointer font-semibold">{q}</summary>
          <p className="mt-3 leading-7 text-zinc-600 dark:text-zinc-300">{a}</p>
        </details>
      ))}
    </section>
  );
}

export function PracticeNotes({ zh }: { zh: boolean }) {
  const examples = zh
    ? [
        [
          '初学者 · 把时间说清楚',
          'Friday at eight, please.',
          '先练最重要的两个信息。说 Friday 时把开头的音发清楚，再在 eight 前稍停一下。回听时只检查一件事，店员能不能记对日期和时间？把 Friday 换成 Sunday，再试一次。',
        ],
        [
          '中级 · 提出备选方案',
          'If eight is full, could we come a little earlier?',
          '先说限制，再提出备选方案。在 full 后面停一下，后半句一口气说完。把 earlier 换成 later，听听意思怎么变。再想一个适合自己安排的时间。',
        ],
        [
          '进阶 · 确认对方的意思',
          'Just to check, is that a table for four this Friday or next Friday?',
          '用自己的话复述预订，留一个细节给对方确认。对比 this 和 next 的重音。再想象餐馆只剩露台座位，试着问下雨时能否换到室内。',
        ],
      ]
    : [
        [
          'Beginner · Get the time right',
          'Friday at eight, please.',
          'Say just the two details the host needs. Give Friday and eight a little extra weight. Play your reply once with your eyes closed. Could you write down the correct day and time from the recording alone? Change Friday to Sunday and repeat without reading.',
        ],
        [
          'Intermediate · Offer a backup',
          'If eight is full, could we come a little earlier?',
          'Start with the problem, pause after “full,” then make the request in one breath. Change earlier to later. Notice how one word changes what the host needs to look for. Now offer a specific time that works for someone joining you after work.',
        ],
        [
          'Advanced · Clear up a misunderstanding',
          'Just to check, is that a table for four this Friday or next Friday?',
          'Repeat the booking in your own words and leave one detail open for confirmation. Stress “this” and “next” so the listener knows exactly what to check. For a harder turn, imagine the only table left is outside. Ask what happens if it rains.',
        ],
      ];
  const faq = zh
    ? [
        [
          'AITalk 是什么？',
          'AITalk 是一款可以在网页和 iPhone 上使用的口语练习工具。你可以跟着课程练习，也可以和 AI 外教自由对话，练完再查看对话转写。',
        ],
        [
          '不注册可以做什么？',
          '你可以听浏览器朗读英语问题、录下自己的回答、选句子并看解释。三道题都可以反复练习。示范回答来自预先编写的练习。需要针对自己的说法获得 AI 反馈时，再登录进入练习。',
        ],
        [
          '我的录音会保存吗？',
          '试练录音只在当前页面回放。换题、清除或离开后无法从这里找回。录音最长 30 秒。没有麦克风时，直接读出答案也能继续。',
        ],
        [
          '我会读，开口时却想不起词，怎么办？',
          '把句子缩短到一个动作和一个细节。先说 “Friday, please.” 再试 “Could we move it to Friday?” 下一次遇到类似问题，先说出最短的版本，再补充细节。',
        ],
        [
          'AI 会不会听错？',
          '可能会。人名和数字尤其需要核对。登录后看到转写和原意不一致，可以换个安静的地方再说一遍。遇到两种自然的表达时，请导师解释它们适用的场合。',
        ],
        [
          '怎么知道自己在进步？',
          '隔一天重做同一件事，改掉一个条件。比如把餐厅改成理发店，仍然要改约时间。如果不用看原句就能把新日期说清楚，再接住一个追问，这个句型就已经能用起来了。',
        ],
      ]
    : [
        [
          'What is AITalk?',
          'AITalk is a speaking practice app for the web and iPhone. Choose a guided lesson or have an open conversation with an AI tutor. Review the transcript afterwards to find a sentence you want to try again.',
        ],
        [
          'Can I try English speaking practice with AI before I join AITalk?',
          'Start here with a guided rehearsal. Listen to the question, record a short answer and choose a reply to see a language tip. The examples and tips are written in advance. Sign in when you want an AI tutor to respond to what you actually said.',
        ],
        [
          'Where does my recording go?',
          'The AITalk guest recorder keeps your audio on this page. You can listen back for up to 30 seconds of speech per take. Moving to another question, clearing the clip or leaving the page discards it. You can also complete the whole exercise without a microphone.',
        ],
        [
          'Why can I read a sentence but struggle to say it?',
          'Try reducing the sentence to one action and one detail. Start with “Friday, please.” Then build it into “Could we move it to Friday?” The next time a similar question comes up, start with the short answer. Add a detail once you have the floor.',
        ],
        [
          'What if the AI tutor hears the wrong word?',
          'Check the transcript before you accept a correction. Names, times and numbers deserve a second look. If you said “four” and the transcript shows “for,” repeat the phrase in a quieter place with a noun after the number. Try “four people” and listen for the difference.',
        ],
        [
          'How can I tell if my speaking is improving?',
          'Come back tomorrow and change one part of the situation. Move a haircut instead of a dinner reservation. Can you ask for another day without looking at the sentence? Can you answer a follow-up about the time? Those are two concrete things to listen for on your second try.',
        ],
      ];
  return (
    <div className="mx-auto max-w-4xl space-y-14 px-5 py-16 sm:py-24">
      <section>
        <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {zh
            ? '同一段英语对话，三种难度'
            : 'English speaking practice with AI at your level'}
        </h2>
        <p className="my-5 leading-7">
          {zh
            ? '挑一句你能顺口说出的回答。在餐厅改订的练习里，试着换掉一个细节，再听自己的录音。'
            : 'Pick one line you could comfortably say to a restaurant host. Use the AITalk recorder above to say it twice, changing one detail on your second try. Listen for the information a busy host would need to write down.'}
        </p>
        {examples.map(([title, line, note]) => (
          <div
            key={title}
            className="border-t border-zinc-300 py-6 dark:border-white/20"
          >
            <h3 className="font-semibold text-emerald-800 dark:text-emerald-300">
              {title}
            </h3>
            <p lang="en" className="my-2 text-xl font-medium">
              “{line}”
            </p>
            <p className="leading-7 text-zinc-600 dark:text-zinc-300">{note}</p>
          </div>
        ))}
        <Link
          className="font-semibold underline underline-offset-4"
          href="/free"
        >
          {zh
            ? '换个场景，练酒店入住或会议改期'
            : 'Practice a hotel check-in or a work call for free'}
        </Link>
      </section>
      <section>
        <h2 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
          {zh ? '用 AITalk 练好下一句' : 'What to try next on AITalk'}
        </h2>
        {[
          [
            '/tools/english-pronunciation-test',
            zh ? '英语发音测试' : 'English pronunciation test',
            zh
              ? '餐厅里的背景声容易让人听错时间。先读一遍 thirteen 和 thirty，听听重音落在哪里。用 AITalk 的八道辨音题找出最难区分的音，再把数字放回订座对话里。'
              : 'Could a busy host tell thirteen from thirty over the phone? Say both numbers and listen for the stressed syllable. Try eight sound and stress questions on AITalk, then put the pair you found hardest into a full sentence. Record it twice, once slowly and once at your usual pace.',
          ],
          [
            '/tools/speaking-time-calculator',
            zh ? '演讲时长计算器' : 'Speaking time calculator',
            zh
              ? '试练录音每次最长 30 秒。把草稿粘贴到计算器里，填入自己的语速，给日期和时间留出停顿。如果超时，先删去寒暄，保留请求和备选时间。'
              : 'Each take in the AITalk guest recorder lasts up to 30 seconds. Paste your draft into the calculator, set your usual pace and leave room for a pause before the new time. If the answer runs long, cut the introduction and keep the request and one backup option.',
          ],
          [
            '/ai-english-tutor',
            zh ? 'AI 英语外教小课' : 'AI English tutor lessons',
            zh
              ? '想练得更有礼貌？试着用 “Could we…?” 改写一句直接的请求。先看咖啡店的示例，再把同样的问法用在会议改期上。登录 AITalk 后，还可以请外教解释两种问法的语气差别。'
              : 'Try turning “We need a different time” into a question beginning with “Could we…?” Work through a café order, then use the same opening to move a meeting. When you sign in to AITalk, ask your tutor how each version sounds to a colleague you have just met.',
          ],
          [
            '/compare/best-ai-english-speaking-apps',
            zh ? 'AI 英语口语软件对比' : 'Compare AI English speaking apps',
            zh
              ? '用同一个场景比较 AITalk 和其他软件。先改日期，再改人数，看看语伴是否记住前一个细节。最后检查练习结束后能否找到自己想再练的句子。'
              : 'Compare AITalk with other apps using the same two turns. Change the day, then change the number of guests. Does the tutor remember both details? Check whether you can find the sentence you want to repeat after the conversation ends.',
          ],
        ].map(([href, label, tip]) => (
          <div
            key={href}
            className="mt-6 border-t border-zinc-300 pt-5 dark:border-white/20"
          >
            <h3 className="font-semibold text-emerald-800 dark:text-emerald-300">
              <Link href={href} className="underline underline-offset-4">
                {label}
              </Link>
            </h3>
            <p className="mt-2 leading-7 text-zinc-600 dark:text-zinc-300">
              {tip}
            </p>
          </div>
        ))}
      </section>
      <PracticeFAQ zh={zh} questions={faq} />
      <Link
        className="block font-semibold underline underline-offset-4"
        href="/about"
      >
        {zh ? '关于 AITalk 和学习支持' : 'About AITalk and learner support'}
      </Link>
    </div>
  );
}

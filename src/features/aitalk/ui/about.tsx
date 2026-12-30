import { Link } from '@/core/i18n/navigation';

import { PageBreadcrumb } from './structured-data';

export function About({ locale }: { locale: string }) {
  const zh = locale === 'zh';
  return (
    <main className="mx-auto max-w-3xl space-y-6 px-5 pt-32 pb-20 text-lg leading-8">
      <PageBreadcrumb
        locale={locale}
        path="/about"
        label={zh ? '关于 AITalk' : 'About AITalk'}
      />
      <h1 className="text-4xl font-semibold">
        {zh ? '关于 AITalk' : 'About AITalk'}
      </h1>
      <p>
        {zh
          ? 'AITalk 为想多开口的语言学习者提供口语练习。你可以从一节有提示的课程开始，也可以选一个熟悉的话题，和 AI 导师自由对话。'
          : 'AITalk helps language learners rehearse everyday conversations. Start with a guided lesson if you need a prompt, or choose a familiar topic and speak freely with an AI tutor.'}
      </p>
      <h2 className="text-2xl font-semibold">
        {zh ? '一次练习可以怎么做？' : 'What does a session look like?'}
      </h2>
      <p>
        {zh
          ? '假设你临时要改订餐桌。先说清日期和人数，再查看转写，确认 AI 听到的内容。挑一条表达建议，合上提示再说一遍。AI 偶尔也会听错，你可以按实际意思调整。'
          : 'Imagine you need to change a dinner reservation. Say the date and party size, then check the transcript against what you meant. Pick one suggestion and try again without looking. AI can mishear you, so keep the wording that best fits your meaning.'}
      </p>
      <Link className="block underline" href="/free">
        {zh ? '试练餐厅改订对话' : 'Try the reservation dialogue'}
      </Link>
      <h2 className="text-2xl font-semibold">
        {zh ? '联系支持团队' : 'Get help with AITalk'}
      </h2>
      <p>
        {zh
          ? '遇到登录、课程或订阅问题，请发邮件到 '
          : 'For help with sign-in, lessons or subscriptions, email '}
        <a className="underline" href="mailto:support@aitalk.im">
          support@aitalk.im
        </a>
        {zh
          ? '。请说明设备和出错步骤，切勿附上密码或验证码。'
          : '. Include your device and the step where you got stuck. Leave out passwords and verification codes.'}
      </p>
      <Link className="underline" href="/">
        {zh ? '返回首页' : 'Explore AITalk'}
      </Link>
    </main>
  );
}

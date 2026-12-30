import {
  IOS_APP_STORE_URL,
  IOS_SUBSCRIPTIONS_URL,
} from '@/features/aitalk/constants';
import { planPrices } from '@/features/aitalk/lib/plans';
import { PageBreadcrumb } from '@/features/aitalk/ui/structured-data';
import { WebSubscription } from '@/features/aitalk/ui/web-subscription';
import { ArrowRight, ArrowUpRight, BookOpen, Smartphone } from 'lucide-react';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { Link } from '@/core/i18n/navigation';
import { getMetadata } from '@/shared/lib/seo';
import type { PricingItem } from '@/shared/types/blocks/pricing';

export const revalidate = 3600;
export const generateMetadata = getMetadata({
  metadataKey: 'pages.pricing.metadata',
  canonicalUrl: '/pricing',
});

export default async function PricingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const zh = locale === 'zh';
  const t = await getTranslations('pages.pricing');
  const items = t.raw('page.sections.pricing.items') as PricingItem[];
  const plans = planPrices(items);
  const credits = items.find(
    (item) => item.product_id === 'aitalk-free'
  )?.credits;
  const secondary =
    'inline-flex min-h-11 items-center justify-center gap-1 font-semibold text-emerald-800 hover:underline dark:text-emerald-300';

  return (
    <main className="bg-[#f6fbf8] px-3 pt-20 pb-12 text-zinc-950 sm:pt-28 dark:bg-zinc-950 dark:text-white">
      <div className="mx-auto max-w-4xl">
        <PageBreadcrumb
          locale={locale}
          path="/pricing"
          label={zh ? '价格' : 'Pricing'}
        />
        <header className="mb-5 text-center sm:mb-8">
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-5xl">
            {zh ? '选择你的练习方案' : 'AITalk plans'}
          </h1>
        </header>
        <div className="grid items-start gap-3 md:grid-cols-[2fr_3fr] md:grid-rows-[auto_1fr] md:gap-5">
          <section className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-emerald-900/10 bg-white p-4 shadow-sm sm:p-6 dark:border-white/10 dark:bg-zinc-900">
            <div className="min-w-0">
              <h2 className="flex items-center gap-2 text-lg font-bold">
                <BookOpen className="size-5 text-emerald-700 dark:text-emerald-300" />
                {zh ? '免费练习' : 'Free practice'}
              </h2>
              <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
                {zh
                  ? '新账号含 ' + credits + ' 次 AI 额度'
                  : credits + ' AI credits for new accounts'}
              </p>
            </div>
            <Link
              href="/app"
              className="inline-flex min-h-11 items-center justify-center gap-1 rounded-xl bg-emerald-100 px-3 text-sm font-bold text-emerald-900 hover:bg-emerald-200 max-[359px]:w-full md:mt-3 md:w-full"
            >
              {zh ? '开始练习' : 'Start free'}
              <ArrowRight className="size-4" />
            </Link>
          </section>
          <section className="rounded-3xl border border-emerald-700/20 bg-linear-to-br from-[#e0f8ec] to-white p-4 shadow-sm sm:p-6 md:col-start-2 md:row-span-2 md:row-start-1 dark:from-emerald-950 dark:to-zinc-900">
            <h2 className="text-2xl font-bold tracking-tight">AITalk Pro</h2>
            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
              {zh
                ? '订阅期间可持续练习口语，获取导师反馈并听示范朗读。'
                : 'Keep practising with AI conversations, tutor feedback and spoken examples.'}
            </p>
            <WebSubscription zh={zh}>
              <table className="my-3 w-full text-right text-sm tabular-nums">
                <caption className="sr-only">
                  {zh
                    ? '美国 App Store 订阅价格'
                    : 'US App Store subscription prices'}
                </caption>
                <thead className="text-xs text-zinc-600 dark:text-zinc-300">
                  <tr>
                    <th scope="col" className="py-2 text-left">
                      {zh ? '周期' : 'Duration'}
                    </th>
                    <th scope="col">{zh ? '每期总价' : 'Total'}</th>
                    <th scope="col">{zh ? '折合每月' : 'Per month'}</th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((plan) => (
                    <tr
                      key={plan.product}
                      className="border-t border-emerald-900/10 dark:border-white/15"
                    >
                      <th scope="row" className="py-3 text-left font-semibold">
                        {plan.title}
                      </th>
                      <td className="text-base font-bold">{plan.total}</td>
                      <td className="text-emerald-800 dark:text-emerald-200">
                        {plan.monthly}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <a
                className="flex min-h-12 items-center justify-center gap-2 rounded-2xl bg-emerald-700 px-3 text-center text-sm font-bold text-white hover:bg-emerald-800 active:bg-emerald-900"
                href={IOS_APP_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Smartphone className="size-4" />
                {zh
                  ? '在 App Store 查看 AITalk'
                  : 'View AITalk on the App Store'}
                <ArrowUpRight className="size-4" />
              </a>
              <p className="mt-3 text-xs leading-5 text-zinc-600 dark:text-zinc-300">
                {zh
                  ? '以上为美区美元参考价。请在 iPhone App 内选择周期，实际收费以 Apple 确认页为准。订阅按所选周期自动续费，可在 Apple 订阅设置中取消。'
                  : 'US prices in USD. Choose a plan in the iPhone app. Apple shows your local price before you confirm. Plans renew automatically until cancelled in Apple subscriptions.'}
              </p>
            </WebSubscription>
          </section>
          <section className="rounded-3xl border border-emerald-900/10 bg-white px-4 pt-4 pb-1 text-sm sm:px-6 md:col-start-1 md:row-start-2 md:h-full md:p-6 dark:border-white/10 dark:bg-zinc-900">
            <h2 className="font-bold md:text-lg">
              {zh ? '已经订阅？' : 'Already subscribed?'}
            </h2>
            <p className="mt-1 text-zinc-600 dark:text-zinc-300">
              {zh
                ? '网页订阅可在本页管理。Apple 订阅请在 iPhone 上恢复购买，再刷新会员状态。'
                : 'Manage web subscriptions here. For Apple subscriptions, restore purchases on iPhone and refresh your membership.'}
            </p>
            <div className="mt-1 flex flex-wrap gap-x-5 md:flex-col md:items-start">
              <Link className={secondary} href="/me#membership">
                {zh ? '查看会员与额度' : 'Check membership'}
                <ArrowRight className="size-4" />
              </Link>
              <a
                className={secondary}
                target="_blank"
                rel="noopener noreferrer"
                href={IOS_SUBSCRIPTIONS_URL}
              >
                {zh ? '管理 Apple 订阅' : 'Manage Apple subscriptions'}
                <ArrowUpRight className="size-4" />
              </a>
            </div>
          </section>
        </div>
      </div>
    </main>
  );
}

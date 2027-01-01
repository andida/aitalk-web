import {
  IOS_APP_STORE_URL,
  IOS_SUBSCRIPTIONS_URL,
} from '@/features/aitalk/constants';
import { planPrices } from '@/features/aitalk/lib/plans';
import { PageBreadcrumb } from '@/features/aitalk/ui/structured-data';
import { WebSubscription } from '@/features/aitalk/ui/web-subscription';
import {
  ArrowRight,
  ArrowUpRight,
  AudioLines,
  BookOpen,
  Smartphone,
} from 'lucide-react';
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
    'inline-flex min-h-11 items-center gap-1 font-semibold text-emerald-800 hover:underline dark:text-emerald-200';
  return (
    <main className="bg-[#f5f9f7] px-3 pt-20 pb-12 text-zinc-950 max-[359px]:pt-16 sm:px-6 sm:pt-28 dark:bg-zinc-950 dark:text-white">
      <div className="mx-auto max-w-[58rem]">
        <div className="hidden md:block">
          <PageBreadcrumb
            locale={locale}
            path="/pricing"
            label={zh ? '价格' : 'Pricing'}
          />
        </div>
        <div className="group mx-auto grid max-w-lg items-start gap-4 md:max-w-none md:grid-cols-[minmax(0,1fr)_minmax(0,1.14fr)] md:gap-x-10 md:gap-y-6">
          <header className="px-1 md:pt-6">
            <div className="flex items-center gap-3">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-800 text-white">
                <AudioLines aria-hidden className="size-6" />
              </span>
              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                AITalk{' '}
                <span className="text-emerald-800 dark:text-emerald-300">
                  Pro
                </span>
              </h1>
            </div>
            <p className="mt-3 text-[15px] leading-6 text-zinc-700 max-[359px]:text-sm md:mt-5 md:text-lg md:leading-8 dark:text-zinc-300">
              {zh
                ? '每天开口练英语。和 AI 外教连续对话，听示范发音，练习后查看改进建议。'
                : 'Practise daily with guided conversations, audio examples and personal feedback.'}
            </p>
          </header>
          <section
            aria-label={zh ? 'Pro 订阅' : 'Pro subscription'}
            className="rounded-3xl border border-emerald-950/10 bg-white px-4 py-5 shadow-[0_8px_32px_rgba(6,78,59,0.06)] max-[359px]:py-3 sm:p-6 md:col-start-2 md:row-span-3 md:row-start-1 dark:border-white/15 dark:bg-zinc-900"
          >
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
          <section className="flex flex-wrap items-center justify-between gap-x-3 rounded-2xl bg-emerald-100/60 px-4 py-3 group-has-[[data-pro-access]]:hidden md:col-start-1 md:row-start-2 dark:bg-emerald-950">
            <div>
              <h2 className="flex items-center gap-2 font-semibold">
                <BookOpen aria-hidden className="size-4" />
                {zh ? '免费练习' : 'Free practice'}
              </h2>
              <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                {zh
                  ? '新账号含 ' + credits + ' 次 AI 对话'
                  : credits + ' AI conversations for new users'}
              </p>
            </div>
            <Link href="/app" className={secondary}>
              {zh ? '开始练习' : 'Start free'}
              <ArrowRight className="size-4" />
            </Link>
          </section>
          <section className="px-2 text-sm group-has-[[data-web-account]]:hidden md:col-start-1 md:row-start-3">
            <h2 className="font-semibold">
              {zh ? '已经订阅？' : 'Already subscribed?'}
            </h2>
            <p className="mt-1 leading-6 text-zinc-600 dark:text-zinc-300">
              {zh
                ? '用购买时的账号登录即可管理网页订阅。通过 Apple 订阅的用户，请先在 iPhone 上恢复购买。'
                : 'Sign in with your original account to manage a web subscription. For Apple purchases, restore them on your iPhone first.'}
            </p>
            <div className="flex flex-wrap gap-x-4">
              <Link className={secondary} href="/me#membership">
                {zh ? '会员与额度' : 'Check membership'}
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

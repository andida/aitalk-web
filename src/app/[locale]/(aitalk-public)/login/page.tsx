import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getProfileCompleteness } from '@/features/aitalk/data';
import {
  normalizeAitalkRedirect,
  withLocale,
} from '@/features/aitalk/lib/paths';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { AitalkLoginClient } from '@/features/aitalk/ui/login-client';
import { CheckCircle2, Headphones, ShieldCheck, Sparkles } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { getMetadata } from '@/shared/lib/seo';

export const generateMetadata = getMetadata({
  canonicalUrl: '/login',
  noIndex: true,
});

const loginCopy = {
  zh: {
    brand: 'AITalk',
    eyebrow: '每日口语',
    description: '登录后继续上次的课程，或选个新话题聊聊。',
    bullets: ['练习真实对话', '获得表达建议', '复习收藏的句子'],
    title: '继续你的 AI 口语练习。',
    cardTitle: '登录 AITalk',
    cardDescription: '使用邮箱、Google 或 Apple 登录。',
    google: '使用 Google 继续',
    apple: '使用 Apple 继续',
    loading: '正在跳转',
    email: '邮箱',
    password: '密码',
    signIn: '邮箱登录',
    signUp: '创建账号',
    signingIn: '正在登录',
    signingUp: '正在创建',
    createAccount: '创建邮箱账号',
    backToSignIn: '返回登录',
    signUpHint: '还没有账号？',
    signInHint: '已有账号？',
    emailDivider: '或使用第三方账号',
    passwordMinLength: '密码至少 6 位。',
    checkEmail: '请查看邮箱，完成账号验证后再登录。',
    userReadError: '无法读取当前登录用户。',
    error: '登录没有完成，请重新检查邮箱密码，或重新选择 Google / Apple。',
    expiredError: '登录请求已过期，请重新点击 Google 继续。',
    guest: '免登录跟读',
    eligibility: '账号、AI 对话和购买仅限年满 18 周岁的用户。',
    legalPrefix: '登录即表示你同意 AITalk 的',
    privacy: '隐私政策',
    terms: '用户协议',
    legalJoiner: '和',
  },
  en: {
    brand: 'AITalk',
    eyebrow: 'Daily speaking practice',
    description: 'Sign in to pick up your last lesson or explore a new topic.',
    bullets: [
      'Practice real conversations',
      'Get feedback',
      'Review saved phrases',
    ],
    title: 'Continue your AI speaking practice.',
    cardTitle: 'Sign in to AITalk',
    cardDescription:
      'Use email and password, or continue with Google or Apple.',
    google: 'Continue with Google',
    apple: 'Continue with Apple',
    loading: 'Redirecting',
    email: 'Email',
    password: 'Password',
    signIn: 'Sign in with email',
    signUp: 'Create account',
    signingIn: 'Signing in',
    signingUp: 'Creating account',
    createAccount: 'Create an email account',
    backToSignIn: 'Back to sign in',
    signUpHint: 'New to AITalk?',
    signInHint: 'Already have an account?',
    emailDivider: 'or continue with',
    passwordMinLength: 'Use at least 6 characters.',
    checkEmail: 'Check your email to verify your account, then sign in.',
    userReadError: 'Unable to read signed-in user.',
    error:
      'Sign-in was not completed. Please check your email and password, or try Google / Apple again.',
    expiredError: 'The sign-in request expired. Please click Google again.',
    guest: 'Practice without signing in',
    eligibility: 'Accounts, AI chat and purchases are for adults (18+) only.',
    legalPrefix: 'By signing in, you agree to AITalk',
    privacy: 'Privacy Policy',
    terms: 'Terms of Service',
    legalJoiner: 'and',
  },
};

export default async function AitalkLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ code?: string; error?: string; redirect?: string }>;
}) {
  const { locale } = await params;
  const { code, error, redirect: requestedRedirect } = await searchParams;
  const next = normalizeAitalkRedirect(requestedRedirect);

  if (code) {
    const callbackUrl = withLocale('/auth/callback', locale);
    redirect(
      `${callbackUrl}?code=${encodeURIComponent(code)}&next=${encodeURIComponent(next)}`
    );
  }

  const supabase = await createAitalkServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data } = await supabase
      .from('profile')
      .select('*')
      .eq('user_id', user.id)
      .limit(1);
    const complete = getProfileCompleteness(data?.[0] ?? null);
    redirect(withLocale(complete ? next : '/onboarding', locale));
  }

  const copy = locale === 'zh' ? loginCopy.zh : loginCopy.en;
  const errorMessage =
    error === 'bad_oauth_state' ? copy.expiredError : copy.error;

  return (
    <main className="min-h-[100dvh] bg-[#f7f8f4] text-zinc-950 antialiased dark:bg-zinc-950 dark:text-zinc-50">
      <div className="mx-auto grid min-h-[100dvh] max-w-7xl gap-6 px-4 py-6 lg:grid-cols-[1.04fr_0.96fr] lg:items-center lg:px-8">
        <section className="hidden overflow-hidden rounded-lg border border-zinc-200 bg-white p-6 shadow-sm shadow-zinc-900/5 lg:block lg:min-h-[calc(100dvh-3rem)] dark:border-white/10 dark:bg-zinc-900/60">
          <Link
            href="/"
            className="inline-flex items-center gap-3 rounded-full border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50 dark:border-white/10 dark:bg-zinc-950 dark:text-white dark:hover:bg-zinc-900"
          >
            <Image
              src="/logo.svg"
              alt={copy.brand}
              width={28}
              height={28}
              className="size-7"
              priority
            />
            <span>{copy.brand}</span>
          </Link>

          <div className="mt-7 max-w-2xl lg:mt-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-900 dark:border-emerald-400/20 dark:bg-emerald-400/10 dark:text-emerald-100">
              <Sparkles className="size-4" />
              {copy.eyebrow}
            </div>
            <h1 className="mt-4 max-w-[13ch] text-4xl leading-[1.04] font-semibold tracking-tight text-zinc-950 sm:text-5xl 2xl:text-6xl dark:text-white">
              {copy.title}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-zinc-600 dark:text-zinc-300">
              {copy.description}
            </p>
          </div>

          <div className="mt-6 hidden gap-3 sm:grid sm:grid-cols-3 lg:max-w-2xl">
            {copy.bullets.map((item) => (
              <div
                key={item}
                className="rounded-lg border border-zinc-200 bg-[#f7f8f4] p-4 text-sm leading-6 font-medium text-zinc-700 lg:p-3 dark:border-white/10 dark:bg-zinc-950 dark:text-zinc-200"
              >
                <CheckCircle2 className="mb-4 size-5 text-emerald-600" />
                {item}
              </div>
            ))}
          </div>

          <div className="relative mt-6 hidden min-h-[220px] overflow-hidden rounded-lg bg-[#eaf4e8] sm:block sm:min-h-[260px] lg:min-h-[150px] 2xl:min-h-[240px] dark:bg-zinc-950">
            <Image
              src="/imgs/aitalk/hero.png"
              alt="AITalk AI language tutor"
              fill
              sizes="(min-width: 1024px) 52vw, 92vw"
              className="object-contain object-bottom px-8 pt-6"
              priority
            />
          </div>
        </section>

        <section className="flex items-center justify-center lg:min-h-[calc(100dvh-3rem)]">
          <div className="w-full max-w-md rounded-lg border border-zinc-200 bg-white p-6 shadow-2xl shadow-zinc-900/10 md:p-8 dark:border-white/10 dark:bg-zinc-900 dark:shadow-black/30">
            <div className="hidden size-12 items-center justify-center rounded-lg bg-emerald-600 text-white lg:flex">
              <ShieldCheck className="size-6" />
            </div>
            <h2 className="text-3xl font-semibold tracking-tight text-zinc-950 lg:mt-6 dark:text-white">
              {copy.cardTitle}
            </h2>
            <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              {copy.cardDescription}
            </p>

            <a
              href={
                locale === 'zh'
                  ? '/listen-and-repeat?lang=zh'
                  : '/listen-and-repeat'
              }
              className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-200"
            >
              <Headphones className="size-4" aria-hidden="true" />
              {copy.guest}
            </a>
            <p className="mt-4 text-xs leading-5 text-zinc-600 dark:text-zinc-300">
              {copy.eligibility}
            </p>
            <div className="mt-3">
              <AitalkLoginClient
                locale={locale}
                redirect={next}
                copy={{
                  google: copy.google,
                  apple: copy.apple,
                  loading: copy.loading,
                  email: copy.email,
                  password: copy.password,
                  signIn: copy.signIn,
                  signUp: copy.signUp,
                  signingIn: copy.signingIn,
                  signingUp: copy.signingUp,
                  createAccount: copy.createAccount,
                  backToSignIn: copy.backToSignIn,
                  signUpHint: copy.signUpHint,
                  signInHint: copy.signInHint,
                  emailDivider: copy.emailDivider,
                  passwordMinLength: copy.passwordMinLength,
                  checkEmail: copy.checkEmail,
                  userReadError: copy.userReadError,
                }}
              />
            </div>

            {error ? (
              <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm leading-6 text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-200">
                {errorMessage}
              </p>
            ) : null}

            <p className="mt-5 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
              {copy.legalPrefix}{' '}
              <Link
                href="/privacy-policy"
                className="font-medium text-zinc-800 underline underline-offset-4 hover:text-emerald-700 dark:text-zinc-200 dark:hover:text-emerald-300"
              >
                {copy.privacy}
              </Link>{' '}
              {copy.legalJoiner}{' '}
              <Link
                href="/terms-of-service"
                className="font-medium text-zinc-800 underline underline-offset-4 hover:text-emerald-700 dark:text-zinc-200 dark:hover:text-emerald-300"
              >
                {copy.terms}
              </Link>
              .
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

import { ArrowRight, RotateCcw } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';

export function GuestReview({
  zh,
  children,
  retry,
  scene,
}: {
  zh: boolean;
  children: React.ReactNode;
  retry: () => void;
  scene: 'partner' | 'free' | 'speaking_test' | 'tutor';
}) {
  return (
    <div data-result className="space-y-4">
      <p role="status" className="text-xl font-bold">
        {zh ? '本轮练习完成' : 'Practice complete!'}
      </p>
      {children}
      <div className="flex flex-wrap items-center gap-4">
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-800 px-5 font-semibold text-white hover:bg-emerald-900"
          onClick={retry}
        >
          <RotateCcw size={16} />
          {zh ? '再练一轮' : 'Practice again'}
        </button>
        <Link
          href="/practice"
          prefetch={false}
          data-pvuv-event="trial_continue"
          data-pvuv-scene={scene}
          className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4"
        >
          {zh ? '登录后和 AI 对话' : 'Sign in for AI feedback'}{' '}
          <ArrowRight size={16} />
        </Link>
      </div>
      <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-300">
        {zh
          ? 'AI 对话使用账户额度。试练录音和笔记不会转入对话。'
          : 'AI conversations use account credits. Guest recordings and notes stay on this page.'}
      </p>
    </div>
  );
}

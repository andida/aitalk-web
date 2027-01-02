'use client';

import Image from 'next/image';
import { useLinkStatus } from 'next/link';
import { useSelectedLayoutSegment } from 'next/navigation';
import {
  Apple,
  BookOpen,
  ChevronRight,
  Compass,
  ExternalLink,
  Home,
  MessageCircle,
  Settings,
} from 'lucide-react';
import { useLocale, useNow } from 'next-intl';

import { Link } from '@/core/i18n/navigation';
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from '@/shared/components/ui/avatar';
import { Button } from '@/shared/components/ui/button';
import { cn } from '@/shared/lib/utils';

import { IOS_APP_STORE_URL } from '../constants';
import { stripLocale } from '../lib/paths';
import type { AitalkSidebarUser } from '../lib/sidebar-user';
import { TabMemory } from './tab-memory';

const navItems = [
  { href: '/app', label: 'Home', zh: '首页', icon: Home },
  { href: '/lessons', label: 'Lessons', zh: '课程', icon: BookOpen },
  { href: '/practice', label: 'Practice', zh: '练习', icon: MessageCircle },
  { href: '/explore', label: 'Explore', zh: '探索', icon: Compass },
  { href: '/me', label: 'Me', zh: '我的', icon: Settings },
];

function NavigationIcon({ icon: Icon }: { icon: typeof Home }) {
  const { pending } = useLinkStatus();
  return pending ? (
    <span
      aria-hidden
      className="size-5 animate-spin rounded-full border-2 border-current border-r-transparent motion-reduce:animate-none"
    />
  ) : (
    <Icon className="size-5" />
  );
}

function PracticeUpdate({ zh }: { zh: boolean }) {
  const now = useNow();
  if (now.getTime() >= Date.UTC(2027, 0, 19)) return null;
  return (
    <aside className="bg-emerald-50 px-4 py-2 text-center text-xs leading-5 text-emerald-950 dark:bg-emerald-950 dark:text-emerald-100">
      {zh
        ? '新增免登录跟读。1 月 18 日起，现有用户适用更新后的'
        : 'Guest practice is available. From Jan 18, see the updated '}
      <Link className="underline" href="/terms-of-service">
        {zh ? '用户协议' : 'Terms'}
      </Link>
      {zh ? '和' : ' and '}
      <Link className="underline" href="/privacy-policy">
        {zh ? '隐私政策' : 'Privacy Policy'}
      </Link>
      {zh ? '。' : '.'}
    </aside>
  );
}

export function AitalkAppShell({
  children,
  sidebarUser,
}: {
  children: React.ReactNode;
  sidebarUser: AitalkSidebarUser;
}) {
  const zh = useLocale() === 'zh';
  const segment = useSelectedLayoutSegment();
  // Onboarding has its own full-screen layout. Keep the primary navigation
  // mounted for all subsequent page transitions, including loading and errors.
  if (segment === 'onboarding') return children;
  const active = '/' + segment;
  const hideMobileNav = active === '/practice';
  function reselectTab(event: { preventDefault(): void }, href: string) {
    // Detail pages and topic-specific practice still navigate to the tab root.
    if (
      stripLocale(window.location.pathname) !== href ||
      window.location.search
    )
      return;
    event.preventDefault();
    window.scrollTo({ top: 0, behavior: 'instant' });
  }

  return (
    <div className="min-h-[100dvh] bg-[#f6fbf8] text-zinc-950 dark:bg-zinc-950 dark:text-zinc-50">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 overflow-y-auto border-r border-emerald-950/10 bg-white/90 px-5 py-5 backdrop-blur md:flex md:flex-col dark:border-white/10 dark:bg-zinc-950/90">
        <Link href="/app" className="flex items-center gap-3">
          <Image
            src="/logo.svg"
            alt=""
            width={44}
            height={44}
            className="size-11 rounded-2xl object-contain shadow-sm"
          />
          <div>
            <div className="text-lg font-black tracking-tight">AITalk</div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {zh ? '口语练习' : 'Speaking practice'}
            </div>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="mt-8 grid gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const selected = active === item.href;
            return (
              <Button
                key={item.href}
                asChild
                variant={selected ? 'default' : 'ghost'}
                className={cn(
                  'h-12 justify-start rounded-xl text-[15px]',
                  selected
                    ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                    : 'text-zinc-700 hover:bg-emerald-50 dark:text-zinc-200 dark:hover:bg-white/10'
                )}
              >
                <Link
                  href={item.href}
                  onNavigate={(event) => reselectTab(event, item.href)}
                  prefetch={item.href === '/explore' ? true : undefined}
                  aria-label={zh ? item.zh : item.label}
                  aria-current={selected ? 'page' : undefined}
                >
                  <NavigationIcon icon={Icon} />
                  {zh ? item.zh : item.label}
                </Link>
              </Button>
            );
          })}
        </nav>

        <div className="mt-auto rounded-2xl border border-emerald-950/10 bg-emerald-50 p-4 dark:border-white/10 dark:bg-white/5">
          <div className="flex items-center gap-2 text-sm font-bold">
            <Apple className="size-4" />
            iOS App
          </div>
          <Button
            asChild
            className="mt-3 h-10 w-full rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"
          >
            <a
              href={IOS_APP_STORE_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Download AITalk on the App Store"
            >
              {zh ? '前往 App Store' : 'Download on App Store'}
              <ExternalLink className="size-4" />
            </a>
          </Button>
        </div>

        <Link
          href="/me"
          aria-label={`Open profile for ${sidebarUser.name}`}
          className="mt-3 flex min-h-20 items-center gap-3 rounded-2xl border border-emerald-950/10 bg-white p-3 shadow-sm transition-[border-color,background-color] hover:border-emerald-300 hover:bg-emerald-50/70 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none dark:border-white/10 dark:bg-white/5 dark:hover:border-emerald-400/50 dark:hover:bg-emerald-500/10"
        >
          <Avatar className="size-11 border border-emerald-950/10 bg-emerald-100 dark:border-white/10 dark:bg-emerald-500/20">
            {sidebarUser.avatarUrl ? (
              <AvatarImage
                src={sidebarUser.avatarUrl}
                alt={`${sidebarUser.name} profile photo`}
                className="object-cover"
              />
            ) : null}
            <AvatarFallback className="bg-emerald-100 text-sm font-black text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100">
              {sidebarUser.initials}
            </AvatarFallback>
          </Avatar>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-black">
              {sidebarUser.name}
            </span>
            {sidebarUser.email ? (
              <span className="block truncate text-xs text-zinc-500 dark:text-zinc-400">
                {sidebarUser.email}
              </span>
            ) : null}
            <span className="mt-0.5 block truncate text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {sidebarUser.learningSummary}
            </span>
          </span>
          <ChevronRight
            aria-hidden="true"
            className="size-4 shrink-0 text-zinc-400"
          />
        </Link>
      </aside>

      <main
        className={cn(
          hideMobileNav
            ? 'pb-0'
            : 'pb-[calc(6rem+env(safe-area-inset-bottom))]',
          'md:ml-72 md:pb-0'
        )}
      >
        {active === '/app' || active === '/me' ? (
          <PracticeUpdate zh={zh} />
        ) : null}
        <TabMemory>{children}</TabMemory>
      </main>

      {hideMobileNav ? null : (
        <nav
          aria-label="Primary navigation"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-emerald-950/10 bg-white/95 px-2 pt-2 pb-[calc(env(safe-area-inset-bottom)+0.5rem)] backdrop-blur md:hidden dark:border-white/10 dark:bg-zinc-950/95"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const selected = active === item.href;
            const isProfile = item.href === '/me';
            return (
              <Link
                key={item.href}
                href={item.href}
                onNavigate={(event) => reselectTab(event, item.href)}
                prefetch={item.href === '/explore' ? true : undefined}
                aria-label={zh ? item.zh : item.label}
                aria-current={selected ? 'page' : undefined}
                className={cn(
                  'flex min-h-14 touch-manipulation flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-bold transition-transform active:scale-95 motion-reduce:transform-none',
                  selected
                    ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-400/15 dark:text-emerald-200'
                    : 'text-zinc-600 dark:text-zinc-300'
                )}
              >
                {isProfile ? (
                  <Avatar
                    className={cn(
                      'size-5 border',
                      selected
                        ? 'border-emerald-700'
                        : 'border-emerald-950/15 dark:border-white/20'
                    )}
                  >
                    {sidebarUser.avatarUrl ? (
                      <AvatarImage
                        src={sidebarUser.avatarUrl}
                        alt=""
                        className="object-cover"
                      />
                    ) : null}
                    <AvatarFallback
                      className={cn(
                        'text-[9px] font-black',
                        selected
                          ? 'bg-emerald-700 text-white'
                          : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-100'
                      )}
                    >
                      {sidebarUser.initials}
                    </AvatarFallback>
                  </Avatar>
                ) : (
                  <NavigationIcon icon={Icon} />
                )}
                {zh ? item.zh : item.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

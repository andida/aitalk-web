import { redirect } from 'next/navigation';
import { signOutAction } from '@/features/aitalk/actions';
import {
  getCollectList,
  getLanguages,
  getProfile,
  getProfileCompleteness,
  getStatistics,
  getTeachers,
  getUsage,
} from '@/features/aitalk/data';
import { focusLabel } from '@/features/aitalk/lib/learning-settings';
import { membershipLabel } from '@/features/aitalk/lib/membership';
import { withLocale } from '@/features/aitalk/lib/paths';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { AitalkAppShell } from '@/features/aitalk/ui/app-shell';
import { CourseLevelPicker } from '@/features/aitalk/ui/course-level-picker';
import { LearningSettings } from '@/features/aitalk/ui/learning-settings';
import {
  StudyCalendar,
  StudyDayCount,
} from '@/features/aitalk/ui/study-calendar';
import { StudyLibrary } from '@/features/aitalk/ui/study-library';
import { TutorPreference } from '@/features/aitalk/ui/tutor-preference';
import { BookMarked, CalendarDays, LogOut, MessageCircle } from 'lucide-react';

import { Link } from '@/core/i18n/navigation';
import { Button } from '@/shared/components/ui/button';
import { Card, CardContent } from '@/shared/components/ui/card';

export default async function MePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const supabase = await createAitalkServerClient();
  const profile = await getProfile(supabase).catch(() => null);
  if (!profile || !getProfileCompleteness(profile)) {
    redirect(withLocale('/onboarding', locale));
  }

  const [stats, collects, usage, teachers, languages] = await Promise.all([
    getStatistics(supabase).catch(() => ({
      todayTime: '0',
      totalTime: '0',
      days: null,
    })),
    getCollectList(supabase).catch(() => null),
    getUsage(supabase).catch(() => null),
    getTeachers(supabase, profile.learn_language || undefined).catch(() => []),
    getLanguages(supabase).catch(() => []),
  ]);
  const zh = locale === 'zh';
  const learn = profile.learn_language || 'English';
  const native = profile.native_language || 'English';
  const codes = Object.fromEntries(
    languages.map((lang) => [lang.language_name, lang.language_code])
  );
  if (profile.native_language_code)
    codes[native] = profile.native_language_code;
  if (profile.learn_language_code) codes[learn] = profile.learn_language_code;
  const usageRow = usage?.[0];

  return (
    <AitalkAppShell active="/me">
      <div className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
        <section className="rounded-3xl border border-emerald-950/10 bg-white p-5 shadow-sm md:p-8 dark:border-white/10 dark:bg-white/5">
          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                {zh ? '个人资料' : 'Profile'}
              </div>
              <h1 className="mt-2 text-3xl font-black tracking-tight md:text-5xl">
                {profile?.nick_name || 'AITalk learner'}
              </h1>
              <p className="mt-3 text-sm leading-6 text-zinc-600 dark:text-zinc-300">
                {zh
                  ? `母语为 ${native}，正在学习 ${learn}。目标为 ${profile.learning_goal}。`
                  : `Learning ${learn} from ${native} · ${profile.learning_goal}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <LearningSettings
                initial={{
                  name: profile.nick_name || '',
                  learn,
                  native,
                  focus: profile.learning_focus || 'confidence',
                  minutes: profile.daily_study_minutes || 10,
                }}
                languages={languages.map((l) => l.language_name)}
              />
              <Button asChild variant="outline" className="min-h-11 rounded-xl">
                <Link href="/me" locale={zh ? 'en' : 'zh'}>
                  {zh ? 'English' : '简体中文'}
                </Link>
              </Button>
              <form action={signOutAction.bind(null, locale)}>
                <Button variant="outline" className="h-11 rounded-xl">
                  <LogOut className="size-5" />
                  {zh ? '退出登录' : 'Sign out'}
                </Button>
              </form>
            </div>
          </div>
        </section>

        <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-4">
          <Metric
            icon={CalendarDays}
            label={zh ? '学习天数' : 'Study days'}
            value={<StudyDayCount days={stats.days} userId={profile.user_id} />}
          />
          <Metric
            icon={MessageCircle}
            label={zh ? '今日练习次数' : 'Times today'}
            value={stats.todayTime}
          />
          <Metric
            icon={BookMarked}
            label={zh ? '收藏数' : 'Saved items'}
            value={collects ? String(collects.length) : '—'}
          />
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2">
          <Card className="rounded-3xl border-emerald-950/10 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
            <CardContent className="px-5">
              <h2 className="text-xl font-black">
                {zh ? '学习设置' : 'Learning settings'}
              </h2>
              <div className="mt-4 text-sm">
                <TutorPreference
                  key={profile.user_id + learn}
                  userId={profile.user_id}
                  language={learn}
                  teachers={teachers.map(({ id, name }) => ({ id, name }))}
                />
              </div>
              <dl className="mt-3 grid gap-3 text-sm">
                <Row
                  label={zh ? '等级' : 'Level'}
                  value={
                    <CourseLevelPicker
                      language={learn}
                      level={profile.level_language}
                    />
                  }
                />
                <Row
                  label={zh ? '学习重点' : 'Focus'}
                  value={focusLabel(
                    profile?.learning_focus || 'confidence',
                    zh
                  )}
                />
                <Row
                  label={zh ? '每日目标' : 'Daily goal'}
                  value={`${profile?.daily_study_minutes || 10} ${zh ? '分钟' : 'minutes'}`}
                />
              </dl>
            </CardContent>
          </Card>

          <Card className="rounded-3xl border-emerald-950/10 bg-white shadow-sm dark:border-white/10 dark:bg-white/5">
            <CardContent className="px-5">
              <h2 className="text-xl font-black">
                {zh ? '账号状态' : 'Account status'}
              </h2>
              <dl className="mt-4 grid gap-3 text-sm">
                <Row label="VIP" value={membershipLabel(usageRow, locale)} />
                <Row
                  label={zh ? '累计练习次数' : 'Total practice count'}
                  value={stats.totalTime}
                />
                <Row
                  label={zh ? '学习计划' : 'Plan'}
                  value={
                    profile.learning_plan_created
                      ? zh
                        ? '已制定'
                        : 'Ready'
                      : zh
                        ? '未制定'
                        : 'Missing'
                  }
                />
              </dl>
            </CardContent>
          </Card>
        </div>
        <div className="mt-6 grid items-start gap-4 lg:grid-cols-2">
          <StudyLibrary
            key={profile.user_id + learn + native}
            items={collects}
            learn={learn}
            native={native}
            codes={codes}
          />
          <StudyCalendar
            key={profile.user_id}
            userId={profile.user_id}
            days={stats.days}
          />
        </div>
      </div>
    </AitalkAppShell>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-emerald-950/10 bg-white p-3 shadow-sm sm:p-5 dark:border-white/10 dark:bg-white/5">
      <Icon className="size-6 text-emerald-600 dark:text-emerald-300" />
      <div className="mt-2 text-2xl font-black">{value}</div>
      <div className="text-sm font-bold text-zinc-500 dark:text-zinc-400">
        {label}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between rounded-2xl bg-emerald-50 px-3 py-2 dark:bg-white/10">
      <dt className="font-bold text-zinc-600 dark:text-zinc-300">{label}</dt>
      <dd className="font-black">{value}</dd>
    </div>
  );
}

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { getPageProfile, requireUser } from '@/features/aitalk/data';
import { stripLocale, withLocale } from '@/features/aitalk/lib/paths';
import { resolveAitalkSidebarUser } from '@/features/aitalk/lib/sidebar-user';
import { createAitalkServerClient } from '@/features/aitalk/supabase/server';
import { AitalkAppShell } from '@/features/aitalk/ui/app-shell';
import { MembershipProvider } from '@/features/aitalk/ui/membership-card';

export default async function AitalkProtectedLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  const supabase = await createAitalkServerClient();
  const user = await requireUser(supabase).catch(() => null);

  if (!user) {
    const headerStore = await headers();
    const pathname = headerStore.get('x-pathname') || '/app';
    const target = stripLocale(pathname);
    redirect(
      `${withLocale('/login', locale)}?redirect=${encodeURIComponent(target)}`
    );
  }

  const profile = await getPageProfile(supabase).catch(() => null);
  return (
    <AitalkAppShell
      key={JSON.stringify([
        user.id,
        locale,
        profile?.learn_language,
        profile?.native_language,
        profile?.level_language,
      ])}
      sidebarUser={resolveAitalkSidebarUser(profile, user)}
    >
      <MembershipProvider owner={user.id} email={user.email} locale={locale}>
        {children}
      </MembershipProvider>
    </AitalkAppShell>
  );
}

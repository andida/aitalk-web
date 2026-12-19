import { setRequestLocale } from 'next-intl/server';

import { PracticeLesson } from '@/features/aitalk/ui/practice-lesson';
import { getMetadata } from '@/shared/lib/seo';

export const revalidate = 3600;
export const generateMetadata = getMetadata({
  metadataKey: 'landing.toefl',
  canonicalUrl: '/toefl-speaking-practice',
});

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <PracticeLesson locale={locale} kind="toefl" />;
}

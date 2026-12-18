import { setRequestLocale } from 'next-intl/server';

import { SpeakingGuide } from '@/features/aitalk/ui/speaking-guide';
import { getMetadata } from '@/shared/lib/seo';

export const revalidate = 3600;
export const generateMetadata = getMetadata({
  metadataKey: 'landing.free',
  canonicalUrl: '/free',
});

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <SpeakingGuide locale={locale} kind="free" />;
}

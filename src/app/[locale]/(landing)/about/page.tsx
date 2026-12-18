import { setRequestLocale } from 'next-intl/server';

import { About } from '@/features/aitalk/ui/about';
import { getMetadata } from '@/shared/lib/seo';

export const revalidate = 3600;
export const generateMetadata = getMetadata({
  metadataKey: 'landing.about',
  canonicalUrl: '/about',
});

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <About locale={locale} />;
}

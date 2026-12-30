import {
  AitalkLanding,
  type AitalkLandingCopy,
} from '@/features/aitalk/ui/aitalk-landing';
import { HomeSchema } from '@/features/aitalk/ui/structured-data';
import { getTranslations, setRequestLocale } from 'next-intl/server';

import { getMetadata } from '@/shared/lib/seo';

export const generateMetadata = getMetadata({
  metadataKey: 'landing.home',
  canonicalUrl: '/',
});

export const revalidate = 3600;

export default async function LandingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations('landing');
  const copy = t.raw('aitalk') as AitalkLandingCopy;

  return (
    <>
      <HomeSchema
        locale={locale}
        title={t('home.title')}
        description={t('home.description')}
      />
      <AitalkLanding copy={copy} zh={locale === 'zh'} />
    </>
  );
}

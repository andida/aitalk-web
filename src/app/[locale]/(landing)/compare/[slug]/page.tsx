import { meta, resolve } from '@/features/aitalk/resources/catalog';
import { ResourcePage } from '@/features/aitalk/resources/resource-page';
import { setRequestLocale } from 'next-intl/server';

import { getMetadata } from '@/shared/lib/seo';

export const revalidate = 3600;
type Props = { params: Promise<{ locale: string; slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { locale, slug } = await params;
  const zh = locale === 'zh';
  return getMetadata(meta(resolve('compare', slug, zh), zh))({ params });
}
export default async function Page({ params }: Props) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  return (
    <ResourcePage section="compare" locale={locale} slug={slug} key={slug} />
  );
}

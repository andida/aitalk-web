import type { MetadataRoute } from 'next';

import { envConfigs } from '@/config';
import { defaultLocale, locales } from '@/config/locale';
import { withLocale } from '@/features/aitalk/lib/paths';
import { publicPages } from '@/features/aitalk/lib/public-pages';

export default function sitemap(): MetadataRoute.Sitemap {
  return publicPages.flatMap((path) => {
    const url = (locale: string) =>
      new URL(withLocale(path, locale), envConfigs.app_url).href;
    const languages = Object.fromEntries(
      locales.map((locale) => [locale, url(locale)])
    );
    languages['x-default'] = url(defaultLocale);
    return locales.map((locale) => ({
      url: url(locale),
      alternates: { languages },
    }));
  });
}

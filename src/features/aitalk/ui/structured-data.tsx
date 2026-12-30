import { IOS_APP_STORE_URL } from '@/features/aitalk/constants';
import { withLocale } from '@/features/aitalk/lib/paths';

import { Link } from '@/core/i18n/navigation';
import { envConfigs } from '@/config';

export function StructuredData({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          '@context': 'https://schema.org',
          ...data,
        }).replace(/</g, '\\u003c'),
      }}
    />
  );
}

export function HomeSchema({
  locale,
  title,
  description,
}: {
  locale: string;
  title: string;
  description: string;
}) {
  const origin = envConfigs.app_url;
  const home = new URL('/', origin).href;
  const publisher = { '@id': home + '#organization' };
  return (
    <StructuredData
      data={{
        '@graph': [
          {
            '@type': 'Organization',
            ...publisher,
            name: 'AITalk',
            url: home,
            logo: new URL('/logo.png', origin).href,
            email: 'support@aitalk.im',
          },
          {
            '@type': 'WebSite',
            '@id': home + '#website',
            name: 'AITalk',
            url: home,
            publisher,
            inLanguage: ['en', 'zh'],
          },
          {
            '@type': 'WebPage',
            url: new URL(withLocale('/', locale), origin).href,
            name: title,
            description,
            inLanguage: locale,
            isPartOf: { '@id': home + '#website' },
            mainEntity: { '@id': home + '#app' },
          },
          {
            '@type': 'SoftwareApplication',
            '@id': home + '#app',
            name: 'AITalk',
            downloadUrl: IOS_APP_STORE_URL,
            description,
            publisher,
            url: new URL(withLocale('/', locale), origin).href,
            applicationCategory: 'EducationalApplication',
            operatingSystem: 'Web, iOS',
            offers: {
              '@type': 'Offer',
              name: 'AITalk Free',
              price: 0,
              priceCurrency: 'USD',
              url: new URL(withLocale('/pricing', locale), origin).href,
            },
          },
        ],
      }}
    />
  );
}

export function PageBreadcrumb({
  locale,
  path,
  label,
}: {
  locale: string;
  path: string;
  label: string;
}) {
  return (
    <nav
      aria-label={locale === 'zh' ? '面包屑导航' : 'Breadcrumb'}
      className="mb-4 flex gap-2 text-sm"
    >
      <GuideBreadcrumb locale={locale} path={path} label={label} />
      <Link href="/" className="underline underline-offset-4">
        AITalk
      </Link>
      <span aria-hidden>/</span>
      <span aria-current="page">{label}</span>
    </nav>
  );
}

export function GuideBreadcrumb({
  locale,
  path,
  label,
}: {
  locale: string;
  path: string;
  label: string;
}) {
  return (
    <StructuredData
      data={{
        '@type': 'BreadcrumbList',
        itemListElement: [
          ['/', 'AITalk'],
          [path, label],
        ].map(([url, name], index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name,
          item: new URL(withLocale(url, locale), envConfigs.app_url).href,
        })),
      }}
    />
  );
}

import { withLocale } from '@/features/aitalk/lib/paths';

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
  description,
}: {
  locale: string;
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
          { '@type': 'WebSite', name: 'AITalk', url: home, publisher },
          {
            '@type': 'SoftwareApplication',
            name: 'AITalk',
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

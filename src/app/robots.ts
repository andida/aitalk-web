import { MetadataRoute } from 'next';

import { envConfigs } from '@/config';

export default function robots(): MetadataRoute.Robots {
  const appUrl = envConfigs.app_url;
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Crawlers must see the 404 or noindex response on private page URLs.
      disallow: ['/*?*q=', '/api/*'],
    },
    sitemap: `${appUrl}/sitemap.xml`,
  };
}

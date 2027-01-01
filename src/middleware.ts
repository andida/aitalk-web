import { NextRequest, NextResponse } from 'next/server';
import {
  checkPath,
  gatedAPI,
  readMode,
} from '@/features/aitalk/lib/learner-access';
import {
  getLocaleFromPath,
  isAitalkAuthPath,
  isAitalkProtectedPath,
  stripLocale,
  withLocale,
} from '@/features/aitalk/lib/paths';
import { publicPages } from '@/features/aitalk/lib/public-pages';
import { updateAitalkSession } from '@/features/aitalk/supabase/middleware';
import { getSessionCookie } from 'better-auth/cookies';
import createIntlMiddleware from 'next-intl/middleware';

import { routing } from '@/core/i18n/config';

const intlMiddleware = createIntlMiddleware(routing);

function privatePage(response: NextResponse) {
  response.headers.set('X-Robots-Tag', 'noindex');
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

function isSupabaseOAuthError(request: NextRequest) {
  const error = request.nextUrl.searchParams.get('error');
  const errorCode = request.nextUrl.searchParams.get('error_code');
  return Boolean(error && errorCode);
}

export async function middleware(request: NextRequest) {
  // Upgrade public page visits before login or locale redirects can keep
  // the learner on HTTP, where the browser disables microphone access.
  if (
    request.nextUrl.origin === 'http://aitalk.im' &&
    (request.method === 'GET' || request.method === 'HEAD')
  ) {
    const secureUrl = new URL(request.url);
    secureUrl.protocol = 'https:';
    return NextResponse.redirect(secureUrl, 308);
  }

  const { pathname } = request.nextUrl;

  // Extract locale from pathname
  const locale = pathname.split('/')[1];
  const isValidLocale = routing.locales.some(
    (supported) => supported === locale
  );
  const pathWithoutLocale = stripLocale(pathname);
  const isAitalkPath =
    isAitalkProtectedPath(pathWithoutLocale) ||
    isAitalkAuthPath(pathWithoutLocale);
  if (pathname === '/practice-access') return privatePage(NextResponse.next());
  const mode = readMode(request.headers.get('cookie') || '');
  if (mode !== 'adult' && gatedAPI(pathname)) {
    return privatePage(
      NextResponse.json({ error: 'practice_mode_required' }, { status: 403 })
    );
  }
  if (pathname.startsWith('/api/aitalk/')) return NextResponse.next();
  if (isAitalkPath && mode !== 'adult') {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return privatePage(new NextResponse(null, { status: 403 }));
    }
    const destination = checkPath(pathname + request.nextUrl.search);
    return privatePage(
      NextResponse.redirect(new URL(destination, request.url))
    );
  }
  const isPrefixedAitalkPath = isValidLocale && isAitalkPath;

  const consolePage = /^\/(admin|settings|activity)(\/|$)/.test(
    pathWithoutLocale
  );
  const consoleAuth = [
    '/sign-in',
    '/sign-up',
    '/verify-email',
    '/no-permission',
  ].includes(pathWithoutLocale);
  // Better Auth requires both settings. AITalk's /login uses Supabase independently.
  if (
    (consolePage || consoleAuth) &&
    (!process.env.DATABASE_URL || !process.env.AUTH_SECRET)
  ) {
    return privatePage(new NextResponse('Not Found', { status: 404 }));
  }

  // Handle internationalization first. AITalk routes live under [locale], and
  // next-intl rewrites /login to /en/login for the default locale. Once an
  // AITalk path already has a locale prefix, let the app route render directly
  // so auth pages do not get proxied or canonicalized again.
  // Both next dev and local next start can pass the internal /en rewrite
  // back to middleware. Preserve the canonical /en redirect on public hosts.
  const localLandingRewrite =
    (process.env.NODE_ENV === 'development' ||
      ['localhost', '127.0.0.1', '[::1]'].includes(request.nextUrl.hostname)) &&
    locale === routing.defaultLocale &&
    publicPages.includes(pathWithoutLocale);
  let intlResponse =
    isPrefixedAitalkPath || localLandingRewrite
      ? NextResponse.next()
      : intlMiddleware(request);

  if (pathWithoutLocale === '/' && isSupabaseOAuthError(request)) {
    const signInUrl = new URL(
      withLocale('/login', getLocaleFromPath(pathname)),
      request.url
    );
    signInUrl.searchParams.set('redirect', '/app');
    signInUrl.searchParams.set(
      'error',
      request.nextUrl.searchParams.get('error_code') || 'oauth_error'
    );
    return privatePage(NextResponse.redirect(signInUrl));
  }

  if (isAitalkPath) {
    const sessionResult = await updateAitalkSession(request, intlResponse);
    intlResponse = sessionResult.response;

    if (isAitalkProtectedPath(pathWithoutLocale) && !sessionResult.user) {
      const signInUrl = new URL(
        withLocale('/login', getLocaleFromPath(pathname)),
        request.url
      );
      signInUrl.searchParams.set(
        'redirect',
        pathWithoutLocale + request.nextUrl.search
      );
      return privatePage(NextResponse.redirect(signInUrl));
    }
  }

  // Session check only. The layout and pages enforce RBAC.
  if (consolePage && !getSessionCookie(request)) {
    const signInUrl = new URL(
      isValidLocale ? `/${locale}/sign-in` : '/sign-in',
      request.url
    );
    signInUrl.searchParams.set(
      'callbackUrl',
      pathWithoutLocale + request.nextUrl.search
    );
    return privatePage(NextResponse.redirect(signInUrl));
  }

  intlResponse.headers.set('x-pathname', request.nextUrl.pathname);
  intlResponse.headers.set('x-url', request.url);

  if (consolePage || consoleAuth || isAitalkPath) {
    return privatePage(intlResponse);
  }

  // Remove Set-Cookie from public pages to allow caching
  if (
    !pathWithoutLocale.startsWith('/sign-') &&
    !pathWithoutLocale.startsWith('/auth')
  ) {
    intlResponse.headers.delete('Set-Cookie');

    // Cache-Control header for public pages
    const cacheControl = 'public, s-maxage=3600, stale-while-revalidate=14400';

    intlResponse.headers.set('Cache-Control', cacheControl);
    intlResponse.headers.set('CDN-Cache-Control', cacheControl);
    intlResponse.headers.set('Cloudflare-CDN-Cache-Control', cacheControl);
  }

  return intlResponse;
}

export const config = {
  matcher: [
    '/api/aitalk/:path*',
    '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
    '/(admin|settings|activity)/:path*',
    '/(en|zh)/(admin|settings|activity)/:path*',
  ],
};

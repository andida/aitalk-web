import { NextRequest, NextResponse } from 'next/server';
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
  const isPrefixedAitalkPath = isValidLocale && isAitalkPath;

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
    return NextResponse.redirect(signInUrl);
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
      const redirect = NextResponse.redirect(signInUrl);
      redirect.headers.set('X-Robots-Tag', 'noindex');
      return redirect;
    }
  }

  // Only check authentication for admin routes
  if (
    pathWithoutLocale.startsWith('/admin') ||
    pathWithoutLocale.startsWith('/settings') ||
    pathWithoutLocale.startsWith('/activity')
  ) {
    // Check if session cookie exists
    const sessionCookie = getSessionCookie(request);

    // If no session token found, redirect to sign-in
    if (!sessionCookie) {
      const signInUrl = new URL(
        isValidLocale ? `/${locale}/sign-in` : '/sign-in',
        request.url
      );
      // Add the current path (including search params) as callback - use relative path for multi-language support
      const callbackPath = pathWithoutLocale + request.nextUrl.search;
      signInUrl.searchParams.set('callbackUrl', callbackPath);
      return NextResponse.redirect(signInUrl);
    }

    // For admin routes, we need to check RBAC permissions
    // Note: Full permission check happens in the page/API route level
    // This is a lightweight session check to prevent unauthorized access
    // The detailed permission check (admin.access and specific permissions)
    // will be done in the layout or individual pages using requirePermission()
  }

  intlResponse.headers.set('x-pathname', request.nextUrl.pathname);
  intlResponse.headers.set('x-url', request.url);

  // Remove Set-Cookie from public pages to allow caching
  // We exclude admin, settings, activity, and auth pages from this behavior
  if (
    !pathWithoutLocale.startsWith('/admin') &&
    !pathWithoutLocale.startsWith('/settings') &&
    !pathWithoutLocale.startsWith('/activity') &&
    !isAitalkProtectedPath(pathWithoutLocale) &&
    !isAitalkAuthPath(pathWithoutLocale) &&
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

  // For all other routes (including /, /sign-in, /sign-up, /sign-out), just return the intl response
  return intlResponse;
}

export const config = {
  matcher: '/((?!api|trpc|_next|_vercel|.*\\..*).*)',
};

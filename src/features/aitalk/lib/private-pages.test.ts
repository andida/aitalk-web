import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';

const accessKey = 'aitalk_practice_v1';

async function checkPrivate(path: string, status: number, cookie = '') {
  const response = await middleware(
    new NextRequest('https://aitalk.im' + path, { headers: { cookie } })
  );
  assert.equal(response.status, status, path);
  assert.equal(response.headers.get('X-Robots-Tag'), 'noindex', path);
  assert.match(response.headers.get('Cache-Control') || '', /no-store/, path);
  return response;
}

test('unconfigured console is unavailable, independent of AITalk login', async () => {
  delete process.env.DATABASE_URL;
  delete process.env.AUTH_SECRET;
  for (const prefix of ['', '/en', '/zh']) {
    for (const path of [
      '/admin',
      '/admin/settings/general',
      '/admin/payments',
      '/settings/payments',
      '/activity',
      '/sign-in',
    ]) {
      await checkPrivate(prefix + path, 404);
    }
  }
});

test('sign-in and guest practice work regardless of any previous practice mode', async () => {
  for (const mode of ['', 'limited', 'guided', 'adult', 'unknown']) {
    const cookie = mode ? accessKey + '=' + mode : '';
    const redirect = await checkPrivate('/zh/practice?lesson=2', 307, cookie);
    const target = new URL(redirect.headers.get('location')!);
    assert.equal(target.pathname, '/zh/login');
    assert.equal(target.searchParams.get('redirect'), '/practice?lesson=2');
    for (const path of [
      '/login',
      '/zh/login',
      '/zh/auth/callback?code=test',
      '/listen-and-repeat?lang=zh',
    ]) {
      const result = await checkPrivate(path, 200, cookie);
      assert.equal(result.cookies.has(accessKey), Boolean(mode));
      if (mode) assert.equal(Number(result.cookies.get(accessKey)?.expires), 0);
    }
  }
});

test('old links return to the original page without resubmitting a form', async () => {
  for (const [query, expected] of [
    ['lang=zh', '/zh/login'],
    ['next=%2Fzh%2Flessons%3Flesson%3D2', '/zh/lessons?lesson=2'],
    ['next=%2Fauth%2Fcallback%3Fcode%3Dabc', '/auth/callback?code=abc'],
    ['next=%2F%2Fexample.org', '/login'],
    ['next=%2Fpractice-access', '/login'],
  ]) {
    const result = await checkPrivate(
      '/practice-access?' + query,
      303,
      accessKey + '=guided'
    );
    assert.equal(
      result.headers.get('location'),
      'https://aitalk.im' + expected
    );
  }
});

test('configured console keeps localized callbacks and noindex with or without a session cookie', async () => {
  process.env.DATABASE_URL = 'test';
  process.env.AUTH_SECRET = 'test';
  const redirect = await checkPrivate('/zh/settings/payments?page=2', 307);
  const target = new URL(redirect.headers.get('location')!);
  assert.equal(target.pathname, '/zh/sign-in');
  assert.equal(
    target.searchParams.get('callbackUrl'),
    '/settings/payments?page=2'
  );
  await checkPrivate('/sign-in', 200);
  await checkPrivate('/admin/payments', 200, 'better-auth.session_token=test');
});

test('public pages keep their normal indexing and caching', async () => {
  for (const path of [
    '/',
    '/zh',
    '/ai-speaking-partner',
    '/zh/ai-speaking-partner',
    '/administrator',
  ]) {
    const response = await middleware(
      new NextRequest('https://aitalk.im' + path)
    );
    assert.equal(response.headers.get('X-Robots-Tag'), null);
    assert.match(response.headers.get('Cache-Control') || '', /public/);
  }
});

test('the local default-locale rewrite of the legal pages does not redirect again', async () => {
  for (const route of ['/privacy-policy', '/terms-of-service']) {
    const result = await middleware(
      new NextRequest('http://127.0.0.1:3000/en' + route)
    );
    assert.equal(result.status, 200);
    assert.equal(result.headers.get('location'), null);
    assert.match(result.headers.get('Cache-Control') || '', /public/);
    const canonical = await middleware(
      new NextRequest('https://aitalk.im/en' + route)
    );
    assert.equal(
      canonical.headers.get('location'),
      'https://aitalk.im' + route
    );
  }
});

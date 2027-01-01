import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';

import { accessKey } from './learner-access';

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
  for (const mode of ['', 'limited', 'guided']) {
    const cookie = mode ? accessKey + '=' + mode : '';
    const gate = await checkPrivate('/zh/practice?lesson=2', 307, cookie);
    const destination = new URL(gate.headers.get('location')!);
    assert.equal(destination.pathname, '/practice-access');
    assert.equal(destination.searchParams.get('next'), '/zh/practice?lesson=2');
    assert.equal(destination.searchParams.get('lang'), 'zh');
    await checkPrivate('/zh/login', 307, cookie);
    await checkPrivate('/api/aitalk/billing/checkout', 403, cookie);
    await checkPrivate('/api/aitalk/voice-channel', 403, cookie);
  }
  const adult = accessKey + '=adult';
  const redirect = await checkPrivate('/zh/practice?lesson=2', 307, adult);
  const target = new URL(redirect.headers.get('location')!);
  assert.equal(target.pathname, '/zh/login');
  assert.equal(target.searchParams.get('redirect'), '/practice?lesson=2');
  await checkPrivate('/zh/login', 200, adult);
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

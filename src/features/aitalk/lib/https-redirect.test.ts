import assert from 'node:assert/strict';
import test from 'node:test';
import { NextRequest } from 'next/server';
import { middleware } from '@/middleware';

test('upgrade HTTP before practice authentication, keeping locale and query', async () => {
  const path = '/zh/practice?lesson=1&mode=review';
  const response = await middleware(new NextRequest('http://aitalk.im' + path));
  assert.equal(response.status, 308);
  assert.equal(response.headers.get('location'), 'https://aitalk.im' + path);
});

test('HTTPS and local development do not redirect to production', async () => {
  for (const url of ['https://aitalk.im/', 'http://localhost:3000/']) {
    const response = await middleware(new NextRequest(url));
    assert.equal(response.headers.get('location'), null);
  }
});

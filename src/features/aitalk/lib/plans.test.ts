import assert from 'node:assert/strict';
import test from 'node:test';

import en from '../../../config/locale/messages/en/pages/pricing.json';
import zh from '../../../config/locale/messages/zh/pages/pricing.json';
import { appleProducts, isWebCheckout, planPrices } from './plans';

test('both storefronts show the same totals and per-month equivalents', () => {
  for (const copy of [en, zh]) {
    const items = copy.page.sections.pricing.items;
    assert.equal(
      items.find((item) => item.product_id === 'aitalk-free')?.credits,
      6
    );
    assert.deepEqual(
      planPrices(items).map((row) => [row.total, row.monthly]),
      [
        ['$9.99', '$9.99'],
        ['$34.99', '$5.83'],
        ['$49.99', '$4.17'],
      ]
    );
    assert.deepEqual(
      planPrices(items).map((row) => row.product),
      Object.keys(appleProducts)
    );
    assert.ok(items.every((item) => !isWebCheckout(item)));
  }
});
test('checkout cannot sell a native subscription even if its store link is missing', () => {
  const product = {
    product_id: 'web-plan',
    amount: 999,
    currency: 'USD',
    title: 'Web',
  };
  for (const product_id of [...Object.keys(appleProducts), 'aitalk-free', ''])
    assert.equal(isWebCheckout({ ...product, product_id }), false);
  assert.ok(isWebCheckout(product));
  assert.equal(isWebCheckout({ ...product, button: { url: '/login' } }), false);
  for (const amount of [0, -1, NaN, 1.5])
    assert.equal(isWebCheckout({ ...product, amount }), false);
  assert.deepEqual(
    planPrices([
      { ...product, product_id: 'aitalk_pro_month', currency: 'EUR' },
    ]),
    []
  );
});

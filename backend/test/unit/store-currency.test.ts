import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { EntityManager } from 'typeorm';
import { ConflictException } from '@nestjs/common';
import { Product } from '../../libs/database/src/entities';
import {
  SHOP_CURRENCY_RATE_REQUIRED_CODE,
  SHOP_CURRENCY_UNSUPPORTED_CODE,
  convertProductPrices,
  convertShopPriceCents,
  convertStoreCurrency,
} from '../../apps/api/src/modules/stores/store-currency';

const RATE = 89_500;

function product(overrides: Partial<Product> = {}): Product {
  return Object.assign(new Product(), {
    id: 'product-1',
    storeId: 'store-1',
    name: 'Item',
    slug: 'item',
    priceCents: '1050',
    compareAtPriceCents: null,
    currency: 'USD',
    options: null,
    ...overrides,
  });
}

function fakeManager(products: Product[], rate: number) {
  const saved: Product[] = [];
  const manager = {
    find: async () => products,
    getRepository: () => ({
      findOneBy: async () => ({ lbpExchangeRate: rate }),
    }),
    save: async (rows: Product[]) => {
      saved.push(...rows);
      return rows;
    },
  } as unknown as EntityManager;
  return { manager, saved };
}

test('converting cents keeps integer amounts in both directions', () => {
  assert.equal(convertShopPriceCents('1050', 'USD', 'LBP', RATE), '93975000');
  assert.equal(convertShopPriceCents('35000000', 'LBP', 'USD', RATE), '391');
  // 35,000,050 cents rounds half up to 391 USD cents.
  assert.equal(convertShopPriceCents('35000050', 'LBP', 'USD', RATE), '391');
  assert.equal(convertShopPriceCents('8950000', 'LBP', 'USD', RATE), '100');
  assert.equal(convertShopPriceCents('500', 'USD', 'USD', RATE), '500');
});

test('a product conversion rewrites price, old price and option values', () => {
  const item = product({
    compareAtPriceCents: '2000',
    options: [
      {
        name: 'Size',
        values: [
          { label: 'M', priceCents: '100' },
          { label: 'L', priceCents: null },
        ],
      },
    ],
  });
  convertProductPrices(item, 'LBP', RATE);
  assert.equal(item.currency, 'LBP');
  assert.equal(item.priceCents, '93975000');
  assert.equal(item.compareAtPriceCents, '179000000');
  assert.equal(item.options?.[0]?.values[0]?.priceCents, '8950000');
  assert.equal(item.options?.[0]?.values[1]?.priceCents, null);

  // Rounding can make an old price no longer higher; it is dropped instead of
  // advertising a discount that is not one.
  const rounded = product({
    currency: 'LBP',
    priceCents: '35000050',
    compareAtPriceCents: '35000050',
  });
  convertProductPrices(rounded, 'USD', RATE);
  assert.equal(rounded.priceCents, '391');
  assert.equal(rounded.compareAtPriceCents, null);
});

test('changing the shop currency converts only items in another currency', async () => {
  const usd = product({ id: 'usd', currency: 'USD', priceCents: '1050' });
  const already = product({ id: 'lbp', currency: 'LBP', priceCents: '5000' });
  const { manager, saved } = fakeManager([usd, already], RATE);
  const count = await convertStoreCurrency(manager, 'store-1', 'LBP');
  assert.equal(count, 1);
  assert.equal(usd.priceCents, '93975000');
  assert.equal(usd.currency, 'LBP');
  assert.equal(already.priceCents, '5000');
  assert.equal(saved.length, 1);

  const untouched = fakeManager([already], RATE);
  assert.equal(
    await convertStoreCurrency(untouched.manager, 'store-1', 'LBP'),
    0,
  );
  assert.equal(untouched.saved.length, 0);
});

test('a currency change refuses unsupported items or a missing rate', async () => {
  const unsupported = fakeManager(
    [product({ currency: 'EUR', priceCents: '1000' })],
    RATE,
  );
  await assert.rejects(
    convertStoreCurrency(unsupported.manager, 'store-1', 'LBP'),
    (error: unknown) =>
      error instanceof ConflictException &&
      (error.getResponse() as { code?: string }).code ===
        SHOP_CURRENCY_UNSUPPORTED_CODE,
  );
  assert.equal(unsupported.saved.length, 0);

  const noRate = fakeManager([product({ currency: 'USD' })], 0);
  await assert.rejects(
    convertStoreCurrency(noRate.manager, 'store-1', 'LBP'),
    (error: unknown) =>
      error instanceof ConflictException &&
      (error.getResponse() as { code?: string }).code ===
        SHOP_CURRENCY_RATE_REQUIRED_CODE,
  );
  assert.equal(noRate.saved.length, 0);
});

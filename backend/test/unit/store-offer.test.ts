import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DesignSettings } from '../../libs/database/src/entities';
import {
  applyShopOfferCents,
  shopOffer,
  shopOfferForCategory,
  shopOfferPercent,
  validOfferEndsAt,
} from '../../libs/database/src/store-offer';

test('a shop offer is only live when enabled and inside its bounds', () => {
  assert.equal(shopOfferPercent(null), 0);
  assert.equal(shopOfferPercent(undefined), 0);
  assert.equal(shopOfferPercent({}), 0);
  assert.equal(shopOfferPercent({ offerPercent: 10 }), 0);
  assert.equal(shopOfferPercent({ offerEnabled: true }), 0);
  assert.equal(shopOfferPercent({ offerEnabled: false, offerPercent: 10 }), 0);
  assert.equal(shopOfferPercent({ offerEnabled: true, offerPercent: 10 }), 10);
  assert.equal(shopOfferPercent({ offerEnabled: true, offerPercent: 1 }), 1);
  assert.equal(shopOfferPercent({ offerEnabled: true, offerPercent: 90 }), 90);
  assert.equal(shopOfferPercent({ offerEnabled: true, offerPercent: 0 }), 0);
  assert.equal(shopOfferPercent({ offerEnabled: true, offerPercent: 91 }), 0);
  assert.equal(shopOfferPercent({ offerEnabled: true, offerPercent: 10.5 }), 0);
  assert.equal(
    shopOfferPercent({
      offerEnabled: true,
      offerPercent: '10',
    } as unknown as DesignSettings),
    0,
  );
});

test('a sale is scoped to the whole shop or to selected categories', () => {
  const all = shopOffer({ offerEnabled: true, offerPercent: 10 });
  assert.deepEqual(all, {
    percent: 10,
    scope: 'all',
    categoryIds: [],
    endsAt: null,
  });
  assert.equal(shopOfferForCategory(all, null), 10);
  assert.equal(shopOfferForCategory(all, 'anything'), 10);

  const sale = shopOffer({
    offerEnabled: true,
    offerPercent: 20,
    offerScope: 'categories',
    offerCategoryIds: ['cat-a', 'cat-b', 'cat-a'],
  });
  assert.deepEqual(sale, {
    percent: 20,
    scope: 'categories',
    categoryIds: ['cat-a', 'cat-b'],
    endsAt: null,
  });
  assert.equal(shopOfferForCategory(sale, 'cat-a'), 20);
  assert.equal(shopOfferForCategory(sale, 'cat-c'), 0);
  assert.equal(shopOfferForCategory(sale, null), 0);
  // No selected category must never widen into a shop-wide sale.
  assert.equal(
    shopOffer({
      offerEnabled: true,
      offerPercent: 20,
      offerScope: 'categories',
      offerCategoryIds: [],
    }),
    null,
  );
});

test('a sale end date is inclusive and malformed dates never expire it early', () => {
  assert.equal(validOfferEndsAt('2026-07-24'), '2026-07-24');
  assert.equal(validOfferEndsAt('2026-02-30'), null);
  assert.equal(validOfferEndsAt('July 24'), null);
  assert.equal(validOfferEndsAt(''), null);

  const settings: DesignSettings = {
    offerEnabled: true,
    offerPercent: 10,
    offerEndsAt: '2026-07-24',
  };
  assert.equal(
    shopOffer(settings, new Date('2026-07-24T23:59:59.999Z'))?.percent,
    10,
  );
  assert.equal(shopOffer(settings, new Date('2026-07-25T00:00:00.000Z')), null);
  assert.equal(
    shopOffer(
      { ...settings, offerEndsAt: 'not-a-date' },
      new Date('2030-01-01T00:00:00.000Z'),
    )?.percent,
    10,
  );
});

test('an offer keeps cents integer and rounds half up to the cent', () => {
  assert.equal(applyShopOfferCents('500', 10), '450');
  assert.equal(applyShopOfferCents('505', 10), '455');
  assert.equal(applyShopOfferCents('504', 10), '454');
  assert.equal(applyShopOfferCents('1', 10), '1');
  assert.equal(applyShopOfferCents('0', 10), '0');
  assert.equal(applyShopOfferCents('500', 90), '50');
  // A malformed percent or amount can never crash a cart read.
  assert.equal(applyShopOfferCents('500', 0), '500');
  assert.equal(applyShopOfferCents('500', -5), '500');
  assert.equal(applyShopOfferCents('500', 95), '50');
  assert.equal(applyShopOfferCents('not-a-price', 10), 'not-a-price');
});

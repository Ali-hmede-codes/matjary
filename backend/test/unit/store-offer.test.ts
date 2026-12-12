import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DesignSettings } from '../../libs/database/src/entities';
import {
  applyShopOfferCents,
  shopOfferPercent,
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

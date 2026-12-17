import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { QueryRunner } from 'typeorm';
import type { DesignSettings } from '../../libs/database/src/entities';
import { UpdateStoreDto } from '../../apps/api/src/modules/stores/dto/update-store.dto';
import { ShopCurrency1796510400000 } from '../../libs/database/src/migrations/1796510400000-ShopCurrency';
import { StoreCarousel1796596800000 } from '../../libs/database/src/migrations/1796596800000-StoreCarousel';
import {
  StoreDesignSettingsDto,
  DESIGN_CATALOG_LAYOUT_KEYS,
  DESIGN_CATEGORY_INDEX_STYLE_KEYS,
  DESIGN_COVER_SHAPE_KEYS,
  DESIGN_OFFER_DESIGN_KEYS,
  DESIGN_POST_LAYOUT_KEYS,
  DESIGN_RHYTHM_KEYS,
  DESIGN_TEMPLATE_KEYS,
} from '../../apps/api/src/modules/stores/dto/store-design.dto';
import { storedDesignSettings } from '../../apps/api/src/modules/stores/store-design';

const categoryA = '0b8f4bd8-8dd6-4df1-9a52-6c7c64f5f2a4';
const categoryB = '5f0b2b45-92ba-4a1d-8b2d-9a3f1c7d6e10';

function designErrors(value: unknown) {
  return validateSync(plainToInstance(StoreDesignSettingsDto, value), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
}

test('store design DTO accepts the studio vocabulary and rejects unknown keys', () => {
  assert.equal(
    designErrors({
      template: 'atelier',
      palette: 'ivory',
      customColors: {
        surface: '#FFFFFF',
        ink: '#112233',
        accent: '#445566',
      },
      typography: 'editorial',
      shape: 'soft',
      density: 'airy',
      hero: 'poster',
      coverShape: 'waves',
      postsLayout: 'cover',
      catalogLayout: 'gallery',
      accentLayout: 'cards',
      thirdLayout: 'menu',
      rhythm: 'repeat3',
      categoryIndexStyle: 'poster',
      showCategoryImages: true,
      showCategoryAction: false,
      splitCategoryTitle: true,
      showProductImages: true,
      showProductDescriptions: false,
      offerEnabled: true,
      offerPercent: 10,
      offerTitle: '10% off everything',
      offerNote: 'Applied automatically in your cart.',
      offerScope: 'categories',
      offerCategoryIds: [categoryA, categoryB],
      offerEndsAt: '2026-07-24',
      offerDesign: 'shopping',
      categoryLayouts: [{ categoryId: categoryA, layout: 'menu' }],
    }).length,
    0,
  );
  assert.equal(
    designErrors({
      rhythm: 'custom',
      catalogLayout: 'cards',
      categoryLayouts: [
        { categoryId: categoryA, layout: 'menu' },
        { categoryId: categoryB, layout: 'poster' },
      ],
    }).length,
    0,
  );
  assert.equal(designErrors({ customColors: null }).length, 0);
  for (const value of [
    { template: 'not-a-template' },
    { postsLayout: 'carousel-of-doom' },
    { coverShape: 'split' },
    { coverShape: 'not-an-edge' },
    { palette: 'neon' },
    { customColors: { surface: 'red' } },
    { customColors: { ink: '#12345' } },
    { customColors: { accent: '#1234567' } },
    { customColors: { surface: '#ffffff', highlight: '#ffffff' } },
    { customColors: { surface: 123 } },
    { rhythm: 'every3' },
    { rhythm: 'every7' },
    { thirdLayout: 'nope' },
    { categoryIndexStyle: 'carousel' },
    { categoryIndexStyle: '' },
    { categoryLayouts: [{ categoryId: 'not-a-uuid', layout: 'menu' }] },
    { categoryLayouts: [{ categoryId: categoryA, layout: 'nope' }] },
    { showProductImages: 'yes' },
    { showCategoryImages: 'yes' },
    { showCategoryAction: 1 },
    { splitCategoryTitle: 'no' },
    { offerEnabled: 'yes' },
    { offerPercent: 0 },
    { offerPercent: 91 },
    { offerPercent: 10.5 },
    { offerPercent: '10' },
    { offerTitle: 'x'.repeat(49) },
    { offerNote: 'x'.repeat(121) },
    { offerScope: 'selected' },
    { offerScope: '' },
    { offerCategoryIds: ['x'.repeat(65)] },
    { offerCategoryIds: Array.from({ length: 201 }, () => categoryA) },
    { offerEndsAt: 'July 24' },
    { offerEndsAt: '' },
    { offerDesign: 'rounded' },
    { unexpectedKnob: true },
  ])
    assert.ok(designErrors(value).length > 0, JSON.stringify(value));
});

test('store design vocabulary stays aligned across layouts', () => {
  assert.equal(DESIGN_POST_LAYOUT_KEYS.length, 16);
  assert.ok(DESIGN_POST_LAYOUT_KEYS.includes('spotlight'));
  assert.ok(DESIGN_POST_LAYOUT_KEYS.includes('list'));
  assert.ok(DESIGN_POST_LAYOUT_KEYS.includes('cover'));
  assert.ok(DESIGN_POST_LAYOUT_KEYS.includes('tiles'));
  assert.ok(DESIGN_POST_LAYOUT_KEYS.includes('reel'));
  assert.ok(DESIGN_POST_LAYOUT_KEYS.includes('stagger'));
  assert.ok(DESIGN_POST_LAYOUT_KEYS.includes('drift'));
  assert.ok(DESIGN_POST_LAYOUT_KEYS.includes('modular'));
  assert.ok(DESIGN_POST_LAYOUT_KEYS.includes('rows'));
  assert.equal(
    (DESIGN_POST_LAYOUT_KEYS as readonly string[]).includes('columns'),
    false,
  );
  assert.equal(DESIGN_COVER_SHAPE_KEYS.length, 17);
  assert.ok(DESIGN_COVER_SHAPE_KEYS.includes('waves'));
  assert.ok(DESIGN_COVER_SHAPE_KEYS.includes('mountains'));
  assert.ok(DESIGN_COVER_SHAPE_KEYS.includes('curveAsymmetrical'));
  assert.equal(
    (DESIGN_COVER_SHAPE_KEYS as readonly string[]).includes('split'),
    false,
  );
  assert.ok(DESIGN_TEMPLATE_KEYS.includes('pulse'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('menu'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('shelves'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('overlay'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('bento'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('ribbon'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('rows'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('banner'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('cover'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('pop'));
  assert.ok(DESIGN_CATALOG_LAYOUT_KEYS.includes('stacked'));
  assert.ok(DESIGN_CATEGORY_INDEX_STYLE_KEYS.includes('poster'));
  assert.ok(DESIGN_CATEGORY_INDEX_STYLE_KEYS.includes('split'));
  assert.ok(DESIGN_CATEGORY_INDEX_STYLE_KEYS.includes('compact'));
  assert.ok(DESIGN_CATEGORY_INDEX_STYLE_KEYS.includes('banner'));
  assert.ok(DESIGN_CATEGORY_INDEX_STYLE_KEYS.includes('chips'));
  assert.ok(DESIGN_OFFER_DESIGN_KEYS.includes('ticket'));
  assert.ok(DESIGN_OFFER_DESIGN_KEYS.includes('shopping'));
  assert.ok(DESIGN_OFFER_DESIGN_KEYS.includes('seal'));
  assert.equal(DESIGN_OFFER_DESIGN_KEYS.length, 3);
  assert.ok(DESIGN_RHYTHM_KEYS.includes('custom'));
  assert.equal(DESIGN_RHYTHM_KEYS.length, 4);
});

test('saved design drops stale categories, duplicates, and foreign values', () => {
  const stored = storedDesignSettings(
    {
      template: 'table',
      palette: 'sand',
      customColors: {
        surface: '#ABCDEF',
        ink: 'not-a-color',
        accent: '#00FF00',
      },
      coverShape: 'waves',
      postsLayout: 'grid',
      thirdLayout: 'menu',
      rhythm: 'custom',
      categoryIndexStyle: 'split',
      showCategoryImages: true,
      showCategoryAction: false,
      splitCategoryTitle: true,
      offerEnabled: true,
      offerPercent: 15,
      offerTitle: '  Weekend treat  ',
      offerNote: '  Ten percent off, this week only.  ',
      offerScope: 'categories',
      offerCategoryIds: [categoryA, categoryB],
      offerEndsAt: '2026-07-24',
      categoryLayouts: [
        { categoryId: categoryA, layout: 'menu' },
        { categoryId: categoryA, layout: 'cards' },
        { categoryId: categoryB, layout: 'gallery' },
        { categoryId: 'deleted-category', layout: 'menu' },
      ],
      // Older clients could smuggle anything into the JSON column.
      customCss: 'body { display: none }',
      showProductImages: true,
      showProductDescriptions: 'nope' as unknown as boolean,
    } as DesignSettings,
    [categoryA, categoryB],
  );
  assert.deepEqual(stored, {
    template: 'table',
    palette: 'sand',
    customColors: { surface: '#abcdef', accent: '#00ff00' },
    coverShape: 'waves',
    postsLayout: 'grid',
    thirdLayout: 'menu',
    rhythm: 'custom',
    categoryIndexStyle: 'split',
    showCategoryImages: true,
    showCategoryAction: false,
    splitCategoryTitle: true,
    offerEnabled: true,
    offerPercent: 15,
    offerTitle: 'Weekend treat',
    offerNote: 'Ten percent off, this week only.',
    offerScope: 'categories',
    offerCategoryIds: [categoryA, categoryB],
    offerEndsAt: '2026-07-24',
    categoryLayouts: [
      { categoryId: categoryA, layout: 'menu' },
      { categoryId: categoryB, layout: 'gallery' },
    ],
    showProductImages: true,
  });
  // An out-of-range percentage and overlong copy are dropped, never clamped
  // silently into a campaign the owner did not choose.
  assert.deepEqual(
    storedDesignSettings(
      {
        offerEnabled: true,
        offerPercent: 120,
        offerTitle: 'x'.repeat(49),
        offerNote: '  ',
      },
      [],
    ),
    { offerEnabled: true },
  );
  assert.equal(storedDesignSettings(null, []), null);
  assert.equal(storedDesignSettings(undefined, null), null);
  assert.deepEqual(storedDesignSettings({ offerDesign: 'seal' }, []), {
    offerDesign: 'seal',
  });
  // An empty object is a valid reset, not a null save.
  assert.deepEqual(storedDesignSettings({}, []), {});
  assert.deepEqual(
    storedDesignSettings(
      { customColors: { surface: 'red', ink: '#12345' } },
      [],
    ),
    {},
  );
  assert.deepEqual(storedDesignSettings({ customColors: null }, []), {});
  // A category sale keeps only the owner's live categories, and a real
  // calendar day; a malformed one is dropped rather than silently applied.
  assert.deepEqual(
    storedDesignSettings(
      {
        offerEnabled: true,
        offerPercent: 20,
        offerScope: 'categories',
        offerCategoryIds: [categoryB, categoryA, categoryB, 'deleted'],
        offerEndsAt: '2026-07-24',
      },
      [categoryA, categoryB],
    ),
    {
      offerEnabled: true,
      offerPercent: 20,
      offerScope: 'categories',
      offerCategoryIds: [categoryB, categoryA],
      offerEndsAt: '2026-07-24',
    },
  );
  assert.deepEqual(
    storedDesignSettings(
      { offerEndsAt: '2026-02-30', offerScope: 'elsewhere' } as never,
      [],
    ),
    {},
  );
  // Categories are only pruned when the caller supplied the live id list.
  assert.deepEqual(
    storedDesignSettings(
      { categoryLayouts: [{ categoryId: 'some-category', layout: 'cards' }] },
      null,
    ),
    { categoryLayouts: [{ categoryId: 'some-category', layout: 'cards' }] },
  );
});

test('the shop currency is validated and migrates reversibly', async () => {
  const storeErrors = (value: unknown) =>
    validateSync(plainToInstance(UpdateStoreDto, value), { whitelist: true });
  assert.equal(storeErrors({ currency: 'USD' }).length, 0);
  assert.equal(storeErrors({ currency: 'LBP' }).length, 0);
  // Only the two currencies used in Lebanon are shop preferences; item-level
  // currencies stay available on the product editor for imported catalogues.
  assert.ok(storeErrors({ currency: 'EUR' }).length > 0);
  assert.ok(storeErrors({ currency: 'usd' }).length > 0);

  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql);
    },
  } as unknown as QueryRunner;
  const migration = new ShopCurrency1796510400000();
  await migration.up(runner);
  assert.equal(queries.length, 1);
  assert.match(
    queries[0] ?? '',
    /ADD COLUMN `currency` CHAR\(3\) NOT NULL DEFAULT 'USD'/u,
  );
  queries.length = 0;
  await migration.down(runner);
  assert.equal(queries[0], 'ALTER TABLE `stores` DROP COLUMN `currency`');
});

test('the carousel keeps three processed keys and has reversible DDL', async () => {
  const storeErrors = (value: unknown) =>
    validateSync(plainToInstance(UpdateStoreDto, value), { whitelist: true });
  const keys = [
    'media/a/jpeg-480.jpg',
    'media/b/jpeg-480.jpg',
    'media/c/jpeg-480.jpg',
  ];
  assert.equal(storeErrors({ carouselImageKeys: keys }).length, 0);
  assert.equal(storeErrors({ carouselImageKeys: null }).length, 0);
  assert.ok(
    storeErrors({ carouselImageKeys: [...keys, 'media/d/jpeg-480.jpg'] })
      .length > 0,
  );
  assert.ok(storeErrors({ carouselImageKeys: ['ok', 3] }).length > 0);

  const queries: string[] = [];
  const runner = {
    query: async (sql: string) => {
      queries.push(sql);
      // The down() guard counts carousel assets before dropping the column.
      return /COUNT\(\*\)/u.test(sql) ? [{ count: 0 }] : undefined;
    },
  } as unknown as QueryRunner;
  const migration = new StoreCarousel1796596800000();
  await migration.up(runner);
  assert.match(queries[0] ?? '', /ADD COLUMN `carousel_image_keys` JSON NULL/u);
  assert.match(queries.join('\n'), /'store_carousel'/u);
  queries.length = 0;
  await migration.down(runner);
  assert.equal(
    queries.at(-1),
    'ALTER TABLE `stores` DROP COLUMN `carousel_image_keys`',
  );
});

test('saved design overrides are bounded', () => {
  const entries = Array.from({ length: 250 }, (_, index) => ({
    categoryId: `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`,
    layout: 'cards',
  }));
  const stored = storedDesignSettings({ categoryLayouts: entries }, null);
  assert.equal(stored?.categoryLayouts?.length, 200);
});

import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import type { QueryRunner } from 'typeorm';
import {
  CreateCategoryDto,
  MoveCategoryDto,
  UpdateCategoryDto,
} from '../../apps/api/src/modules/categories/dto/category.dto';
import {
  CategoriesService,
  swapCategoryPositions,
} from '../../apps/api/src/modules/categories/categories.service';
import {
  Store,
  StoreCategory,
  User,
  UserSubscription,
} from '../../libs/database/src/entities';
import { CategoryImageUpload1796424000000 } from '../../libs/database/src/migrations/1796424000000-CategoryImageUpload';

const valid = (type: new () => object, value: unknown) =>
  validateSync(plainToInstance(type, value), {
    whitelist: true,
    forbidNonWhitelisted: true,
  });

test('category image links accept direct http(s) image URLs', () => {
  for (const imageUrl of [
    'https://cdn.example.com/categories/video-production.png',
    'https://cdn.example.com/category.webp?width=600&quality=80',
    'http://localhost:5173/category.png',
    'HTTPS://EXAMPLE.COM/CATEGORY.PNG',
  ]) {
    assert.equal(
      valid(CreateCategoryDto, { name: 'Video', imageUrl }).length,
      0,
      imageUrl,
    );
    assert.equal(valid(UpdateCategoryDto, { imageUrl }).length, 0, imageUrl);
  }
});

test('category image links trim whitespace and an empty value clears them', () => {
  const created = plainToInstance(CreateCategoryDto, {
    name: '  Video  ',
    imageUrl: '  https://cdn.example.com/video.png  ',
  });
  assert.equal(created.imageUrl, 'https://cdn.example.com/video.png');
  const cleared = plainToInstance(UpdateCategoryDto, { imageUrl: '   ' });
  assert.equal(cleared.imageUrl, null);
  assert.equal(valid(UpdateCategoryDto, { imageUrl: null }).length, 0);
  assert.equal(valid(UpdateCategoryDto, {}).length, 0);
});

test('category image links reject anything but an absolute http(s) URL', () => {
  for (const imageUrl of [
    'javascript:alert(1)',
    'data:image/png;base64,AAAA',
    'ftp://example.com/category.png',
    '//example.com/category.png',
    'categories/video.png',
    'not a link',
    'https://user:secret@example.com/category.png',
    `https://example.com/${'a'.repeat(2050)}.png`,
    42,
    { url: 'https://example.com/a.png' },
  ])
    assert.ok(
      valid(CreateCategoryDto, { name: 'Video', imageUrl }).length > 0,
      JSON.stringify(imageUrl),
    );
  assert.ok(
    valid(CreateCategoryDto, { name: 'Video', unexpectedKnob: true }).length >
      0,
  );
});

test('category pictures are uploaded variant keys', () => {
  const created = plainToInstance(CreateCategoryDto, {
    name: 'Video',
    imageKey: '  store/a/category-1080.webp  ',
  });
  assert.equal(created.imageKey, 'store/a/category-1080.webp');
  // An empty box clears the picture, exactly like a deleting client.
  const cleared = plainToInstance(UpdateCategoryDto, { imageKey: '   ' });
  assert.equal(cleared.imageKey, null);
  assert.equal(valid(UpdateCategoryDto, { imageKey: null }).length, 0);
  assert.ok(
    valid(CreateCategoryDto, {
      name: 'Video',
      imageKey: 'a'.repeat(513),
    }).length > 0,
  );
  assert.ok(
    valid(CreateCategoryDto, { name: 'Video', imageKey: 42 }).length > 0,
  );
  // The legacy link stays accepted so older rows keep validating.
  assert.equal(
    valid(UpdateCategoryDto, {
      imageUrl: 'https://cdn.example.com/a.png',
    }).length,
    0,
  );
});

test('menu positions accept zero-based whole numbers only', () => {
  assert.equal(valid(MoveCategoryDto, { position: 0 }).length, 0);
  assert.equal(valid(MoveCategoryDto, { position: 12 }).length, 0);
  for (const position of [-1, 1.5, '2', null, undefined])
    assert.ok(
      valid(MoveCategoryDto, { position }).length > 0,
      String(position),
    );
});

test('category positions exchange two places and never shift the rest', () => {
  const list = ['a', 'b', 'c', 'd'];
  swapCategoryPositions(list, 3, 0);
  assert.deepEqual(list, ['d', 'b', 'c', 'a']);
  // The same place, or one that does not exist, changes nothing.
  swapCategoryPositions(list, 0, 0);
  swapCategoryPositions(list, -1, 2);
  swapCategoryPositions(list, 0, 99);
  assert.deepEqual(list, ['d', 'b', 'c', 'a']);
});

const DAY_MS = 24 * 60 * 60 * 1000;

function categoryFixture(sortOrders = [0, 1, 2]) {
  const ids = ['a', 'b', 'c'];
  const names = ['A', 'B', 'C'];
  const store = Object.assign(new Store(), {
    id: 'store-1',
    slug: 'shop',
    ownerId: 'owner-1',
    status: 'active',
  });
  const rows = sortOrders.map((sortOrder, index) =>
    Object.assign(new StoreCategory(), {
      id: ids[index],
      storeId: store.id,
      name: names[index],
      sortOrder,
    }),
  );
  const saved: StoreCategory[] = [];
  const manager = {
    findOne: async (target: unknown) => {
      if (target === User) return { id: 'owner-1', suspendedAt: null };
      if (target === Store) return store;
      return null;
    },
    find: async (target: unknown) => (target === StoreCategory ? rows : []),
    save: async (values: StoreCategory[]) => {
      saved.push(...values);
      return values;
    },
    getRepository: (target: unknown) =>
      target === UserSubscription
        ? {
            find: async () => [
              {
                startsAt: new Date(Date.now() - DAY_MS),
                expiresAt: new Date(Date.now() + 30 * DAY_MS),
                plan: { slug: 'basic', limits: {} },
              },
            ],
          }
        : { findOne: async () => null },
    transaction: async (work: (entityManager: unknown) => Promise<unknown>) =>
      work(manager),
  };
  const service = new CategoriesService(
    { manager, findOneBy: async () => null } as never,
    { manager, findOneBy: async () => null } as never,
    { createQueryBuilder: () => ({}) } as never,
  );
  return { service, rows, saved };
}

test('saving a menu position exchanges it with the category already there', async () => {
  const { service, rows, saved } = categoryFixture();
  const result = await service.move('a', 2, 'shop', 'owner-1');
  // A arrived at 0 and asked for 2: C takes 0, A takes C's old place.
  assert.deepEqual(
    result.items.map((item) => [item.id, item.sortOrder]),
    [
      ['c', 0],
      ['b', 1],
      ['a', 2],
    ],
  );
  const persisted = new Map(
    rows.map((row) => [row.id, row.sortOrder] as const),
  );
  assert.deepEqual(
    ['a', 'b', 'c'].map((id) => [id, persisted.get(id)]),
    [
      ['a', 2],
      ['b', 1],
      ['c', 0],
    ],
  );
  // The untouched middle category is not rewritten.
  assert.deepEqual(saved.map((row) => row.id).sort(), ['a', 'c']);
});

test('a category already in its place is not rewritten', async () => {
  const { service, saved } = categoryFixture();
  const result = await service.move('b', 1, 'shop', 'owner-1');
  assert.deepEqual(
    result.items.map((item) => item.id),
    ['a', 'b', 'c'],
  );
  assert.equal(saved.length, 0);
});

test('a position past the end lands last and heals legacy numbering', async () => {
  const { service, rows } = categoryFixture([0, 5, 9]);
  const result = await service.move('a', 99, 'shop', 'owner-1');
  assert.deepEqual(
    result.items.map((item) => [item.id, item.sortOrder]),
    [
      ['c', 0],
      ['b', 1],
      ['a', 2],
    ],
  );
  // Menu numbers are always 0..n-1 after a move.
  const persisted = new Map(
    rows.map((row) => [row.id, row.sortOrder] as const),
  );
  assert.deepEqual(
    ['a', 'b', 'c'].map((id) => [id, persisted.get(id)]),
    [
      ['a', 2],
      ['b', 1],
      ['c', 0],
    ],
  );
});

test('category picture migration admits uploads and refuses a destructive reversal', async () => {
  const statements: string[] = [];
  let assets = 0;
  const runner = {
    query: async (sql: string) => {
      statements.push(sql);
      return sql.includes('COUNT(*)') ? [{ count: assets }] : [];
    },
  } as unknown as QueryRunner;
  const migration = new CategoryImageUpload1796424000000();
  await migration.up(runner);
  const up = statements.join(' ');
  assert.match(up, /ADD COLUMN `image_key` VARCHAR\(512\)/);
  assert.match(
    up,
    /purpose IN \('store_logo', 'store_banner', 'category_image'\)/,
  );
  assert.match(up, /kind = 'image'/);
  assets = 1;
  await assert.rejects(
    migration.down(runner),
    /Remove uploaded category pictures/,
  );
  assets = 0;
  await migration.down(runner);
  assert.match(statements.at(-1)!, /DROP COLUMN `image_key`/);
});

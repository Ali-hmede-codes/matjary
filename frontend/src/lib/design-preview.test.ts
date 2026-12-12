import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  designPreviewData,
  designPreviewLbpRate,
  previewCart,
  previewPhoto,
  previewSectionProducts,
} from './design-preview.ts';

test('the preview fixtures fill every real card with content', () => {
  for (const restaurant of [false, true]) {
    const data = designPreviewData(restaurant);
    assert.ok(data.posts.length >= 6, 'a post wall needs several posts');
    assert.ok(data.products.length >= 6, 'a product section needs products');
    assert.ok(data.categories.length >= 3, 'the directory needs categories');
    for (const product of data.products) {
      assert.ok(product.name.length > 0);
      assert.match(product.priceCents, /^\d+$/u);
      assert.ok(
        product.imageKeys?.[0]?.startsWith('/preview/'),
        `${product.name} needs a local picture`,
      );
      assert.ok(
        data.categories.some((group) => group.name === product.category),
        `${product.name} must belong to a visible category`,
      );
    }
    for (const post of data.posts) {
      assert.ok(post.title.length > 0);
      assert.ok(post.media.length >= 1, `${post.title} needs a picture`);
      assert.ok(post.media[0]?.primaryUrl.startsWith('/preview/'));
    }
    for (const group of data.categories) {
      assert.ok(group.imageUrl?.startsWith('/preview/'), group.name);
      assert.ok(group.count > 0, `${group.name} needs a count`);
      assert.equal(
        group.count,
        data.products.filter((product) => product.category === group.name)
          .length,
        `${group.name} count must match the sample items`,
      );
    }
  }
  assert.notDeepEqual(
    designPreviewData(true).products.map((product) => product.name),
    designPreviewData(false).products.map((product) => product.name),
  );
});

test('the preview pictures are shipped files and wrap safely', () => {
  const publicDir = join(import.meta.dirname, '..', '..', 'public');
  for (let index = 0; index < 6; index += 1) {
    assert.equal(
      existsSync(join(publicDir, 'preview', `photo-${index + 1}.svg`)),
      true,
      `photo-${index + 1}.svg must ship with the site`,
    );
  }
  assert.equal(previewPhoto(0), '/preview/photo-1.svg');
  assert.equal(previewPhoto(5), '/preview/photo-6.svg');
  assert.equal(previewPhoto(6), '/preview/photo-1.svg');
  assert.equal(previewPhoto(-1), '/preview/photo-2.svg');
  assert.equal(previewPhoto(Number.NaN), '/preview/photo-1.svg');
});

test('a custom preview fills every real section with sample items', () => {
  const data = designPreviewData(false);
  const first = previewSectionProducts(data.products, 0);
  const second = previewSectionProducts(data.products, 1);
  assert.equal(first.length, 4);
  assert.equal(second.length, 4);
  assert.notDeepEqual(
    first.map((product) => product.id),
    second.map((product) => product.id),
    'neighbouring sections should not paint the same four cards',
  );
  // Past the fixture's own count the slices wrap, so a shop with many sections
  // still gets cards in every layout instead of empty grids.
  const wrapped = previewSectionProducts(data.products, 3);
  assert.equal(wrapped.length, 4);
  assert.equal(previewSectionProducts([], 2).length, 0);
  assert.equal(
    previewSectionProducts(data.products, Number.NaN)[0]?.id,
    data.products[0]?.id,
  );
});

test('the preview cart is a read-only stub', async () => {
  const data = designPreviewData(false);
  const cart = previewCart(data.products);
  assert.equal(cart.cart?.itemCount, 0);
  assert.equal(cart.cart?.items.length, 0);
  assert.equal(cart.cart?.subtotalCents, '0');
  assert.equal(cart.busy, false);
  assert.equal(cart.disabled, true);
  assert.equal(cart.error, '');
  assert.equal(await cart.add(data.products[0]!), false);
  assert.doesNotThrow(() =>
    cart.update(
      {
        id: 'preview-line',
        productId: data.products[0]!.id,
        productName: data.products[0]!.name,
        productSlug: data.products[0]!.slug,
        quantity: 1,
        unitPriceCents: data.products[0]!.priceCents,
        lineTotalCents: data.products[0]!.priceCents,
        notes: null,
        selectedOptions: null,
      },
      2,
    ),
  );
  assert.equal(designPreviewLbpRate > 0, true);
});

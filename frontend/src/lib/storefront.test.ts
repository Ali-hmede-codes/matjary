import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  catalogLayout,
  carouselSlides,
  categoryIndexGroups,
  categorySlug,
  findCategoryBySlug,
  formatLbpPrice,
  formatProductPrice,
  groupSelectedOptions,
  lbpPriceLabel,
  lbpRateFor,
  linkCompareAtPriceCents,
  readOwnerStoreId,
  rememberOwnerStore,
  resolveStoreUploadTarget,
  selectOwnerStore,
  storeLifecycleActions,
  isCurrentStore,
  type StoreLifecycleStatus,
  priceInput,
  decimalPrice,
  defaultProductOptionChoices,
  isStoreVerified,
  menuCategoryGroups,
  menuShareDescription,
  normalizeSlug,
  postPath,
  postSlugFromPath,
  productCategoryKey,
  productCompareAtPriceCents,
  productDiscountPercent,
  productFromPriceCents,
  productHasPricedOptions,
  productLbpPriceLabel,
  productOptionSelection,
  productRequiresOptionChoice,
  productPriceLabel,
  optionChoicesPriceCents,
  selectedUnitPriceCents,
  toggleProductOptionChoice,
  slugDraft,
  sizedMediaKey,
  sharePath,
  shareVersion,
  storeCategoryPath,
  storeItemPath,
  storeMenuItemPath,
  storeMenuPath,
  storePostPath,
  storefrontRouteFromPath,
  storeMap,
  storeMediaUrl,
  storePath,
  storePresentation,
  storeProductPath,
  storeSlugFromPath,
  storeSocialLinks,
} from './storefront.ts';

test('owner selection never defaults to archived, trashed, or restricted stores', () => {
  const stores: {
    id: string;
    status: StoreLifecycleStatus;
    restricted?: boolean;
  }[] = [
    { id: 'archived', status: 'archived' },
    { id: 'trash', status: 'trashed' },
    { id: 'restricted', status: 'active', restricted: true },
    { id: 'off', status: 'offline' },
  ];
  assert.equal(selectOwnerStore(stores)?.id, 'off');
  assert.equal(selectOwnerStore(stores, 'archived')?.id, 'archived');
  for (const id of ['trash', 'restricted', 'another-owner'])
    assert.equal(selectOwnerStore(stores, id), undefined);
  assert.equal(selectOwnerStore(stores.slice(0, 3)), undefined);
  assert.deepEqual(
    stores.filter(isCurrentStore).map((s) => s.id),
    ['restricted', 'off'],
  );
});

test('repeated logo and cover replacements use the edited shop without consuming a shop slot', async () => {
  const store = { id: 'existing-shop' };
  const create = async (): Promise<string> => {
    assert.fail('Editing shop photos must never create another shop');
  };
  for (const _purpose of ['store_logo', 'store_banner']) {
    for (let replacement = 0; replacement < 3; replacement++) {
      assert.equal(
        await resolveStoreUploadTarget(store, null, null, create),
        store.id,
      );
    }
  }
  // The edited shop also wins over any stale new-shop state.
  assert.equal(
    resolveStoreUploadTarget(
      store,
      { id: 'other-shop' },
      Promise.resolve('pending-shop'),
      create,
    ),
    store.id,
  );
});

test('new-shop uploads share an in-flight creation and reuse its ID for later pictures', async () => {
  let created: { id: string } | null = null;
  let creating: Promise<string> | null = null;
  let calls = 0;
  const create = () => {
    calls++;
    creating = Promise.resolve().then(() => {
      created = { id: 'new-shop' };
      creating = null;
      return created.id;
    });
    return creating;
  };
  const logo = resolveStoreUploadTarget(undefined, created, creating, create);
  const cover = resolveStoreUploadTarget(undefined, created, creating, create);
  assert.equal(logo, cover);
  assert.deepEqual(await Promise.all([logo, cover]), ['new-shop', 'new-shop']);
  for (let replacement = 0; replacement < 3; replacement++) {
    assert.equal(
      resolveStoreUploadTarget(undefined, created, creating, create),
      'new-shop',
    );
  }
  assert.equal(calls, 1);
});

test('failed new-shop creation does not change the target of an existing-shop upload', async () => {
  const create = async (): Promise<string> => {
    throw new Error('Store limit reached');
  };
  await assert.rejects(
    async () => resolveStoreUploadTarget(undefined, null, null, create),
    /Store limit reached/u,
  );
  assert.equal(
    resolveStoreUploadTarget({ id: 'existing-shop' }, null, null, create),
    'existing-shop',
  );
});

test('owner store choice is remembered per account and validated', () => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
  };
  const storeId = '0b8f4bd8-8dd6-4df1-9a52-6c7c64f5f2a4';
  assert.equal(readOwnerStoreId(storage, 'user-a'), '');
  rememberOwnerStore(storage, 'user-a', storeId);
  assert.equal(readOwnerStoreId(storage, 'user-a'), storeId);
  assert.equal(readOwnerStoreId(storage, 'user-b'), '');
  assert.equal(values.get('matjary:owner-store:user-a'), storeId);
  rememberOwnerStore(storage, 'user-a', null);
  assert.equal(readOwnerStoreId(storage, 'user-a'), '');
  values.set('matjary:owner-store:user-b', 'not-a-store');
  assert.equal(readOwnerStoreId(storage, 'user-b'), '');
  const denied = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('denied');
    },
    removeItem: () => {
      throw new Error('denied');
    },
  };
  assert.equal(readOwnerStoreId(denied, 'user-a'), '');
  rememberOwnerStore(denied, 'user-a', storeId);
});

test('owner lifecycle controls only offer valid actions and Trash offers restore or permanent delete', () => {
  assert.deepEqual(storeLifecycleActions({ status: 'active' }), [
    'offline',
    'archived',
    'trashed',
  ]);
  assert.deepEqual(storeLifecycleActions({ status: 'offline' }), [
    'active',
    'archived',
    'trashed',
  ]);
  assert.deepEqual(storeLifecycleActions({ status: 'archived' }), [
    'restore',
    'trashed',
  ]);
  assert.deepEqual(storeLifecycleActions({ status: 'trashed' }), [
    'restore',
    'delete',
  ]);
  assert.deepEqual(
    storeLifecycleActions({ status: 'offline', restricted: true }),
    ['archived', 'trashed'],
  );
});

test('owner price entry is exact and rejects invalid or unsafe amounts', () => {
  assert.equal(priceInput('12.50'), 1250);
  assert.equal(priceInput('0'), 0);
  assert.equal(priceInput(' 7.1 '), 710);
  assert.equal(priceInput('90071992547409.91'), Number.MAX_SAFE_INTEGER);
  for (const value of ['', '-1', '1e3', '1.005', 'NaN', '90071992547409.92'])
    assert.equal(priceInput(value), null);
  assert.equal(decimalPrice('1250'), '12.50');
});

test('verification requires an active badge and keeps a seven-day grace window', () => {
  const now = Date.parse('2026-10-24T12:00:00Z');
  assert.equal(isStoreVerified(undefined, now), false);
  assert.equal(isStoreVerified({}, now), false);
  assert.equal(isStoreVerified({ hasVerificationBadge: true }, now), true);
  for (const expires of [null, '2026-10-25T12:00:00Z']) {
    assert.equal(
      isStoreVerified(
        { hasVerificationBadge: true, verificationBadgeExpiresAt: expires },
        now,
      ),
      true,
    );
    assert.equal(
      isStoreVerified(
        { hasVerificationBadge: false, verificationBadgeExpiresAt: expires },
        now,
      ),
      false,
    );
  }
  // The tick stays visible while the seven-day renewal window runs.
  for (const expires of [
    '2026-10-24T12:00:00Z',
    '2026-10-23T12:00:00Z',
    '2026-10-20T12:00:00Z',
    '2026-10-18T12:00:00Z',
  ]) {
    assert.equal(
      isStoreVerified(
        { hasVerificationBadge: true, verificationBadgeExpiresAt: expires },
        now,
      ),
      true,
    );
  }
  for (const expires of [
    '2026-10-17T12:00:00Z',
    '2026-10-16T12:00:00Z',
    'invalid',
    '',
  ]) {
    assert.equal(
      isStoreVerified(
        { hasVerificationBadge: true, verificationBadgeExpiresAt: expires },
        now,
      ),
      false,
    );
  }
});

test('a shop carousel keeps three unique, non-empty pictures', () => {
  assert.deepEqual(carouselSlides(null), []);
  assert.deepEqual(
    carouselSlides([
      'media/one.jpg',
      '',
      'media/two.jpg',
      'media/one.jpg',
      'media/three.jpg',
      'media/four.jpg',
    ]),
    ['media/one.jpg', 'media/two.jpg', 'media/three.jpg'],
  );
});

test('shop URLs support deep links', () => {
  assert.equal(storePath('olive-kitchen'), '/stores/olive-kitchen/');
  assert.equal(storeSlugFromPath('/stores/olive-kitchen'), 'olive-kitchen');
  assert.equal(storeSlugFromPath('/stores/olive-kitchen/'), 'olive-kitchen');
  assert.equal(storeSlugFromPath('/stores/%6flive-kitchen'), 'olive-kitchen');
  for (const path of [
    '/',
    '/stores/',
    '/stores/a/products',
    '/stores/%2f',
    '/stores/%',
    '/stores/../',
    '/stores/UPPER',
    `/stores/${'a'.repeat(192)}`,
  ])
    assert.equal(storeSlugFromPath(path), null);
});

test('social share links carry a preview version that changes with the logo', () => {
  const shop = {
    name: 'Olive Kitchen',
    description: 'Lebanese kitchen',
    brandColor: '#254e40',
    logoKey: 'media/one/two/jpeg-480.jpg',
    bannerKey: 'media/one/three/jpeg-1600.jpg',
  };
  const version = shareVersion(shop);
  assert.match(version, /^[a-z0-9]+$/u);
  // The same shop renders the same link, so ordinary shares stay stable.
  assert.equal(shareVersion({ ...shop }), version);
  // A new logo/banner/name/description changes the shared URL; the cached
  // Android preview for the old URL can no longer win.
  for (const patch of [
    { logoKey: 'media/one/four/jpeg-480.jpg' },
    { bannerKey: 'media/one/five/jpeg-1600.jpg' },
    { name: 'Olive Kitchen Beirut' },
    { description: 'A new description' },
    { brandColor: '#994a2c' },
  ]) {
    assert.notEqual(shareVersion({ ...shop, ...patch }), version);
  }
  assert.equal(
    sharePath('/stores/olive-kitchen/', shop),
    `/stores/olive-kitchen/?v=${version}`,
  );
  assert.equal(
    sharePath('/stores/olive-kitchen/?view=catalog', shop),
    `/stores/olive-kitchen/?view=catalog&v=${version}`,
  );
});

test('menu items link to the shop sheet while retail items keep their page', () => {
  assert.equal(
    storeMenuItemPath('olive shop', 'harvest bowl'),
    '/stores/olive%20shop/?item=harvest%20bowl',
  );
  assert.equal(
    storeItemPath(
      { slug: 'olive', storeType: 'restaurant_menu' },
      'harvest-bowl',
    ),
    '/stores/olive/?item=harvest-bowl',
  );
  assert.equal(
    storeItemPath({ slug: 'olive', storeType: 'ecommerce' }, 'harvest-bowl'),
    '/stores/olive/p/harvest-bowl/',
  );
});

test('store type selects the layout and safely derives shop colors', () => {
  const restaurant = storePresentation({
    storeType: 'restaurant_menu',
    brandColor: '#fff',
  });
  assert.equal(restaurant.restaurant, true);
  assert.equal(restaurant.catalogTabLabel, 'Restaurant');
  assert.equal(restaurant.catalogTitle, 'On the menu');
  assert.equal(restaurant.theme['--brand-primary'], '#ffffff');
  assert.equal(restaurant.theme['--brand-on-primary'], '#17231e');
  const retail = storePresentation({
    storeType: 'ecommerce',
    brandColor: '#123456',
  });
  assert.equal(retail.restaurant, false);
  assert.equal(retail.catalogTabLabel, 'Shop');
  assert.equal(storePresentation({ brandColor: null }).catalogTabLabel, 'Shop');
  assert.equal(retail.theme['--brand-primary'], '#123456');
  assert.equal(retail.theme['--brand-on-primary'], '#ffffff');
  assert.notEqual(
    retail.theme['--brand-surface'],
    restaurant.theme['--brand-surface'],
  );
  assert.equal(
    storePresentation({ brandColor: 'red; background:url(x)' }).theme[
      '--brand-primary'
    ],
    '#254e40',
  );
  assert.equal(
    storePresentation({ storeType: 'restaurant_menu', brandColor: null }).theme[
      '--brand-primary'
    ],
    '#994a2c',
  );
});

test('a saved design paints the shop while unsaved shops keep the legacy look', () => {
  const themed = storePresentation({
    storeType: 'ecommerce',
    brandColor: '#123456',
    designSettings: {
      template: 'boutique',
      palette: 'sand',
      typography: 'editorial',
      shape: 'pill',
      density: 'airy',
    },
  });
  assert.equal(themed.theme['--brand-surface'], '#f8f2e7');
  assert.equal(themed.theme['--brand-ink'], '#2c261d');
  assert.equal(themed.theme['--shop-control-radius'], '999px');
  assert.match(themed.theme['--shop-font-display'] ?? '', /serif/u);
  // The owner's brand colour always drives buttons, not the preset.
  assert.equal(themed.theme['--brand-primary'], '#123456');
  // Sale labels retint from the same brand and palette as the shop.
  assert.match(themed.theme['--combo-accent'] ?? '', /^#[\da-f]{6}$/iu);
  assert.match(themed.theme['--combo-highlight'] ?? '', /^#[\da-f]{6}$/iu);
  assert.equal(themed.design?.template, 'boutique');
  assert.equal(
    storePresentation({ storeType: 'ecommerce', brandColor: null }).design,
    null,
  );
});

test('custom colors replace the palette while the brand color stays primary', () => {
  const themed = storePresentation({
    storeType: 'ecommerce',
    brandColor: '#123456',
    designSettings: {
      palette: 'sand',
      customColors: {
        surface: '#fff7e6',
        ink: '#2b1a0f',
        accent: '#c4512d',
      },
    },
  });
  assert.equal(themed.theme['--brand-primary'], '#123456');
  assert.equal(themed.theme['--brand-surface'], '#fff7e6');
  assert.equal(themed.theme['--brand-ink'], '#2b1a0f');
  assert.equal(themed.theme['--brand-secondary'], '#c4512d');
  assert.equal(themed.design?.palette, 'sand');
});

test('menu shops keep a menu signal in share descriptions', () => {
  const line = 'Browse the menu at Alabdalla — dishes, prices, and photos.';
  // The menu line leads so a long owner description cannot truncate it away.
  assert.equal(
    menuShareDescription('Home-style Syrian food.', line),
    `${line} Home-style Syrian food.`,
  );
  assert.equal(menuShareDescription('', line), line);
  assert.equal(menuShareDescription(null, line), line);
  // Owner copy that already mentions the menu is never rewritten.
  assert.equal(
    menuShareDescription('Our menu changes every week.', line),
    'Our menu changes every week.',
  );
  assert.equal(
    menuShareDescription('Menus for every table.', line),
    'Menus for every table.',
  );
});

test('menu categories follow the owner order and absorb product fallbacks', () => {
  const products = [
    {
      category: 'dessert',
      categoryId: 'cat-dessert',
      categoryName: 'Desserts',
    },
    { category: 'food', categoryId: 'cat-mains', categoryName: 'Mains' },
    { category: 'food', categoryId: 'cat-mains', categoryName: 'Mains' },
    { category: 'beverage', categoryId: null, categoryName: null },
  ];
  const groups = menuCategoryGroups(products, [
    { id: 'cat-drinks', name: 'Drinks' },
    { id: 'cat-mains', name: 'Mains' },
    { id: 'cat-dessert', name: 'Desserts' },
  ]);
  // Owner order wins, empty categories are dropped, repeated rows are counted.
  assert.deepEqual(groups, [
    { key: 'cat-mains', name: 'Mains', count: 2 },
    { key: 'cat-dessert', name: 'Desserts', count: 1 },
    { key: 'beverage', name: 'Beverage', count: 1 },
  ]);
  assert.equal(productCategoryKey(products[1]!), 'cat-mains');
  assert.deepEqual(menuCategoryGroups([]), []);
  // A product without any category still gets a visible group, never a blank one.
  assert.deepEqual(
    menuCategoryGroups([
      { category: '', categoryId: null, categoryName: '  ' },
    ]),
    [{ key: '', name: 'Other items', count: 1 }],
  );
});

test('storefront routes resolve shop, category, and product slugs', () => {
  assert.deepEqual(storefrontRouteFromPath('/stores/olive'), {
    shopSlug: 'olive',
  });
  assert.deepEqual(storefrontRouteFromPath('/stores/olive/'), {
    shopSlug: 'olive',
  });
  assert.deepEqual(storefrontRouteFromPath('/stores/olive/c/main-dishes'), {
    shopSlug: 'olive',
    categorySlug: 'main-dishes',
  });
  assert.deepEqual(storefrontRouteFromPath('/stores/olive/p/harvest-bowl'), {
    shopSlug: 'olive',
    productSlug: 'harvest-bowl',
  });
  assert.deepEqual(storefrontRouteFromPath('/stores/olive/post/spring-drop'), {
    shopSlug: 'olive',
    postSlug: 'spring-drop',
  });
  assert.deepEqual(storefrontRouteFromPath('/stores/olive/post/spring-drop/'), {
    shopSlug: 'olive',
    postSlug: 'spring-drop',
  });
  for (const path of [
    '/',
    '/stores',
    '/stores/',
    '/stores/a/products',
    '/stores/a/c/',
    '/stores/a/x/mains',
    '/stores/a/p/b/c',
    '/stores/a/post/',
    '/stores/a/post/b/c',
    '/stores/UPPER',
    '/stores/a/c/UPPER',
    '/stores/%2f',
    '/stores/%',
    '/stores/a/post/UPPER',
  ])
    assert.equal(storefrontRouteFromPath(path), null);
});

test('category slugs stay readable, stable, and unique for other scripts', () => {
  assert.equal(categorySlug('Main Dishes'), 'main-dishes');
  assert.equal(categorySlug('  Café  &  Crêpes '), 'cafe-crepes');
  assert.equal(categorySlug('مشروبات'), categorySlug('مشروبات'));
  assert.match(categorySlug('مشروبات'), /^category-[a-z0-9]{6}$/u);
  assert.notEqual(categorySlug('مشروبات'), categorySlug('حلويات'));
  assert.equal(
    findCategoryBySlug([{ id: 'a', name: 'Main Dishes' }], 'main-dishes')?.id,
    'a',
  );
  assert.equal(
    storeCategoryPath('olive', 'main-dishes'),
    '/stores/olive/c/main-dishes/',
  );
  assert.equal(storeMenuPath('olive'), '/stores/olive/?view=catalog');
  assert.equal(
    storeProductPath('olive', 'harvest-bowl'),
    '/stores/olive/p/harvest-bowl/',
  );
  assert.equal(
    storePostPath('olive', 'spring-drop'),
    '/stores/olive/post/spring-drop/',
  );
  // A shared post keeps its shop; a shop-less post uses the platform path.
  assert.equal(
    postPath({ slug: 'spring-drop', store: { slug: 'olive' } }),
    '/stores/olive/post/spring-drop/',
  );
  assert.equal(postPath({ slug: 'spring-drop' }), '/post/spring-drop');
  assert.equal(postSlugFromPath('/post/spring-drop'), 'spring-drop');
  assert.equal(postSlugFromPath('/post/spring-drop/'), 'spring-drop');
  for (const path of ['/post', '/post/', '/post/a/b', '/post/UPPER'])
    assert.equal(postSlugFromPath(path), null);
});

test('catalog layouts rotate by category position', () => {
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((index) => catalogLayout(index)),
    ['list', 'cards', 'compact', 'list', 'cards', 'compact'],
  );
  assert.equal(catalogLayout(-1), 'list');
  assert.equal(catalogLayout(Number.NaN), 'list');
});

test('public category counts drop empty and duplicate sections', () => {
  assert.deepEqual(
    categoryIndexGroups([
      { id: 'a', name: 'Mains', productCount: 3 },
      { id: 'b', name: 'Empty', productCount: 0 },
      { id: 'a', name: 'Mains', productCount: 1 },
      { id: '', name: 'Broken', productCount: 4 },
    ]),
    [{ key: 'a', name: 'Mains', count: 3, imageUrl: null }],
  );
  assert.deepEqual(categoryIndexGroups([]), []);
  assert.deepEqual(
    categoryIndexGroups([{ id: 'a', name: 'Mains', productCount: 2 }], 3),
    [
      { key: 'a', name: 'Mains', count: 2, imageUrl: null },
      { key: 'uncategorized', name: 'More items', count: 3 },
    ],
  );
  assert.deepEqual(
    categoryIndexGroups([
      {
        id: 'a',
        name: 'Mains',
        productCount: 2,
        imageUrl: '  https://cdn.example.com/mains.png  ',
      },
      { id: 'b', name: 'Drinks', productCount: 1, imageUrl: '   ' },
    ]),
    [
      {
        key: 'a',
        name: 'Mains',
        count: 2,
        imageUrl: 'https://cdn.example.com/mains.png',
      },
      { key: 'b', name: 'Drinks', count: 1, imageUrl: null },
    ],
  );
  // An uploaded picture wins over a legacy link on the same category.
  assert.deepEqual(
    categoryIndexGroups([
      {
        id: 'c',
        name: 'Bakery',
        productCount: 1,
        imageKey: 'store/s/category-1080.webp',
        imageUrl: 'https://cdn.example.com/old.png',
      },
    ]),
    [
      {
        key: 'c',
        name: 'Bakery',
        count: 1,
        imageUrl: '/api/v1/uploads/store%2Fs%2Fcategory-1080.webp',
      },
    ],
  );
  // The saved menu position wins even when the payload arrives out of order.
  assert.deepEqual(
    categoryIndexGroups([
      { id: 'b', name: 'Drinks', productCount: 1, sortOrder: 2 },
      { id: 'a', name: 'Mains', productCount: 2, sortOrder: 0 },
      { id: 'c', name: 'Desserts', productCount: 3, sortOrder: 1 },
    ]).map((group) => group.key),
    ['a', 'c', 'b'],
  );
});

test('shop images preserve opaque keys and reject unsafe URLs', () => {
  assert.equal(
    storeMediaUrl('store/A/logo.webp'),
    '/api/v1/uploads/store%2FA%2Flogo.webp',
  );
  assert.equal(
    storeMediaUrl('store/A%2FB.webp'),
    '/api/v1/uploads/store%2FA%252FB.webp',
  );
  assert.equal(
    storeMediaUrl('/api/v1/uploads/A%2FB.webp'),
    '/api/v1/uploads/A%2FB.webp',
  );
  assert.equal(
    storeMediaUrl('https://cdn.example.test/logo.png'),
    'https://cdn.example.test/logo.png',
  );
  for (const value of [
    null,
    '',
    '../private',
    'a/../private',
    '//evil.test/x',
    'a\\b',
    'javascript:alert(1)',
    'data:image/svg+xml,test',
    'https://user:password@example.test/a',
  ])
    assert.equal(storeMediaUrl(value), undefined);
});

test('avatars can ask a stored image key for a smaller width tier', () => {
  const key =
    'media/store/asset/01683dd4-b579-43a2-a388-f7baec751d3f/' +
    'webp-1080.webp';
  assert.equal(
    sizedMediaKey(key, 480),
    'media/store/asset/01683dd4-b579-43a2-a388-f7baec751d3f/webp-480.webp',
  );
  // The extension must follow the label, not the width alone.
  assert.equal(
    sizedMediaKey('media/store/asset/poster/jpeg-1600.jpg', 480),
    'media/store/asset/poster/jpeg-480.jpg',
  );
  assert.equal(sizedMediaKey(key, 1080), key);
  assert.equal(sizedMediaKey(null, 480), null);
  // Unknown shapes stay untouched so the caller can fall back to the original.
  for (const value of [
    'legacy-logo.webp',
    'media/store/asset/logo.webp',
    'https://cdn.example.test/logo.webp',
  ])
    assert.equal(sizedMediaKey(value, 480), value);
});

test('profile social links show only saved, supported, safe destinations', () => {
  assert.deepEqual(storeSocialLinks(), []);
  assert.deepEqual(storeSocialLinks({ socialMediaLinks: null }), []);
  assert.deepEqual(
    storeSocialLinks({
      socialMediaLinks: {
        instagram: ' https://www.instagram.com/sample/ ',
        telegram: 'https://t.me/sample',
        facebook: 'javascript:alert(1)',
        youtube: 'https://user:password@example.test',
        whatsapp: '',
        tiktok: '   ',
        unsupported: 'https://example.test',
        constructor: 'https://example.test',
      },
    }),
    [
      {
        network: 'instagram',
        label: 'Instagram',
        href: 'https://www.instagram.com/sample/',
      },
      { network: 'telegram', label: 'Telegram', href: 'https://t.me/sample' },
    ],
  );
});

test('shop maps use saved decimal coordinates and a fixed embedded provider', () => {
  const preview = storeMap({
    city: 'Beirut',
    country: 'Lebanon',
    latitude: '33.89380000',
    longitude: '35.50180000',
    mapUrl: 'https://untrusted.example/embed',
  });
  assert.ok(preview);
  const embed = new URL(preview.embedUrl);
  assert.equal(embed.origin, 'https://www.openstreetmap.org');
  assert.equal(embed.pathname, '/export/embed.html');
  assert.equal(embed.searchParams.get('layer'), 'mapnik');
  assert.equal(embed.searchParams.get('marker'), '33.8938,35.5018');
  const [west = NaN, south = NaN, east = NaN, north = NaN] = (
    embed.searchParams.get('bbox') ?? ''
  )
    .split(',')
    .map(Number);
  assert.ok(west < 35.5018 && east > 35.5018);
  assert.ok(south < 33.8938 && north > 33.8938);
  assert.equal(
    new URL(preview.externalUrl).searchParams.get('mlat'),
    '33.8938',
  );
  assert.equal(
    new URL(preview.externalUrl).searchParams.get('mlon'),
    '35.5018',
  );
});

test('shop maps preserve zero and reject missing, invalid, or unmappable pins', () => {
  const base = { city: null, country: null };
  assert.equal(storeMap(undefined), undefined);
  assert.equal(storeMap(null), undefined);
  assert.equal(storeMap({ ...base, address: 'Beirut' }), undefined);
  assert.equal(
    storeMap({ ...base, mapUrl: 'https://example.test/map' }),
    undefined,
  );
  const zero = storeMap({ ...base, latitude: 0, longitude: '0.00000000' });
  assert.ok(zero);
  assert.equal(new URL(zero.embedUrl).searchParams.get('marker'), '0,0');
  for (const [latitude, longitude] of [
    [null, 35],
    [33, undefined],
    ['', 35],
    [' ', 35],
    ['0x21', 35],
    ['33&marker=0,0', 35],
    [NaN, 35],
    [33, Infinity],
    [91, 35],
    [-91, 35],
    [90, 35],
    [33, 181],
    [33, -181],
  ] as const) {
    assert.equal(storeMap({ ...base, latitude, longitude }), undefined);
  }
  for (const [latitude, longitude] of [
    [85.05112878, 180],
    [-85.05112878, -180],
  ]) {
    const edge = storeMap({ ...base, latitude, longitude });
    assert.ok(edge);
    const [west = NaN, south = NaN, east = NaN, north = NaN] = (
      new URL(edge.embedUrl).searchParams.get('bbox') ?? ''
    )
      .split(',')
      .map(Number);
    assert.ok(west >= -180 && east <= 180 && west < east);
    assert.ok(south >= -85.05112878 && north <= 85.05112878 && south < north);
  }
});

test('catalog prices preserve cents even above safe integer limits', () => {
  assert.equal(formatProductPrice('0', 'USD'), '$0.00');
  assert.equal(formatProductPrice('1050', 'USD'), '$10.50');
  assert.equal(
    formatProductPrice('9007199254740999', 'USD'),
    '$90,071,992,547,409.99',
  );
  assert.equal(formatProductPrice('-1', 'USD'), 'Contact for price');
  assert.equal(formatProductPrice('100', 'invalid'), 'Contact for price');
});

test('whole-pound tags drop the empty fraction but keep a real one', () => {
  // Intl separates the "LBP" code from the number with a non-breaking space.
  assert.equal(formatProductPrice('35000000', 'LBP'), 'LBP\u00A0350,000');
  assert.equal(formatProductPrice('0', 'LBP'), 'LBP\u00A00');
  // A pound price with piastres still prints them, so the label matches the row.
  assert.equal(formatProductPrice('35000050', 'LBP'), 'LBP\u00A0350,000.50');
  // Other currencies keep both minor digits, including an exact .00 tail.
  assert.equal(formatProductPrice('35000000', 'EUR'), '€350,000.00');
});

test('LBP prices convert exact USD cents only when the shop opts in', () => {
  assert.equal(formatLbpPrice('1050', 89_500), '939,750 LBP');
  assert.equal(formatLbpPrice('0', 89_500), '0 LBP');
  // A cent converts to a fractional pound; display rounds half up.
  assert.equal(formatLbpPrice('1', 89_525), '895 LBP');
  assert.equal(formatLbpPrice('999', 89_525), '894,355 LBP');
  assert.equal(formatLbpPrice('-1', 89_500), null);
  assert.equal(formatLbpPrice('100', 0), null);
  assert.equal(lbpRateFor(89_500, { showPricesInLbp: true }), 89_500);
  assert.equal(lbpRateFor(89_500, { showPricesInLbp: false }), null);
  assert.equal(lbpRateFor(89_500, null), null);
  assert.equal(lbpRateFor(0, { showPricesInLbp: true }), null);
  assert.equal(lbpRateFor(1.5, { showPricesInLbp: true }), null);
  assert.equal(lbpPriceLabel('1050', 'USD', 89_500), '939,750 LBP');
  assert.equal(lbpPriceLabel('1050', 'EUR', 89_500), null);
  assert.equal(lbpPriceLabel('1050', 'USD', null), null);
  // The converted line works in both directions: an LBP price also reads in
  // dollars, using the same platform rate.
  assert.equal(lbpPriceLabel('35000000', 'LBP', 89_500), '$3.91');
  assert.equal(lbpPriceLabel('8950000', 'LBP', 89_500), '$1.00');
  assert.equal(lbpPriceLabel('35000000', 'LBP', null), null);
  assert.equal(lbpPriceLabel('35000000', 'EUR', 89_500), null);
});

test('product LBP labels keep the lowest reachable price and the from prefix', () => {
  const priced = {
    priceCents: '1000',
    currency: 'USD',
    options: [
      {
        name: 'Size',
        values: [
          { label: 'S', priceCents: '500' },
          { label: 'M', priceCents: '900' },
        ],
      },
    ],
  };
  assert.equal(productLbpPriceLabel(priced, 89_500), 'from 447,500 LBP');
  assert.equal(
    productLbpPriceLabel({ priceCents: '1000', currency: 'USD' }, 89_500),
    '895,000 LBP',
  );
  assert.equal(
    productLbpPriceLabel({ priceCents: '1000', currency: 'USD' }, null),
    null,
  );
  assert.equal(
    productLbpPriceLabel({ priceCents: '35000000', currency: 'LBP' }, 89_500),
    '$3.91',
  );
  assert.equal(
    productLbpPriceLabel(
      {
        priceCents: '35000000',
        currency: 'LBP',
        options: [
          { name: 'Size', values: [{ label: 'S', priceCents: '17500000' }] },
        ],
      },
      89_500,
    ),
    'from $1.96',
  );
});

test('product slugs keep readable URLs while typing and trim on save', () => {
  assert.equal(normalizeSlug('  Crème Brûlée Mug! '), 'creme-brulee-mug');
  assert.equal(
    normalizeSlug('Handmade  Ceramic -- Mug'),
    'handmade-ceramic-mug',
  );
  assert.equal(slugDraft('My-'), 'my-');
  assert.equal(normalizeSlug('My-'), 'my');
  assert.equal(normalizeSlug('!!!'), '');
});

test('product option selection stays complete and in product order', () => {
  const product = {
    options: [
      {
        name: 'Size',
        values: [
          { label: 'S', priceCents: null },
          { label: 'M', priceCents: '200' },
        ],
      },
      {
        name: 'Color',
        values: [
          { label: 'Red', priceCents: null },
          { label: 'Blue', priceCents: '100' },
        ],
      },
    ],
  };
  assert.equal(productOptionSelection(product, {}), null);
  assert.equal(
    productOptionSelection(product, { Size: ['M'], Color: ['Green'] }),
    null,
  );
  assert.deepEqual(
    productOptionSelection(product, { Color: ['Blue'], Size: ['M'] }),
    [
      { name: 'Size', value: 'M', priceCents: '200' },
      { name: 'Color', value: 'Blue', priceCents: '100' },
    ],
  );
});

test('the option sheet preselects one value per single-choice group', () => {
  assert.deepEqual(defaultProductOptionChoices({ options: null }), {});
  assert.deepEqual(
    defaultProductOptionChoices({
      options: [
        {
          name: 'Size',
          values: [
            { label: 'S', priceCents: null },
            { label: 'M', priceCents: '200' },
          ],
        },
        {
          name: 'Color',
          values: [
            { label: 'Red', priceCents: null },
            { label: 'Blue', priceCents: '100' },
          ],
        },
      ],
    }),
    { Size: ['S'], Color: ['Red'] },
  );
  // Extras start unselected so a one-tap add never charges for them.
  assert.deepEqual(
    defaultProductOptionChoices({
      options: [
        { name: 'Size', values: [{ label: 'S', priceCents: null }] },
        {
          name: 'Extras',
          multiple: true,
          values: [{ label: 'More meat', priceCents: '500' }],
        },
      ],
    }),
    { Size: ['S'], Extras: [] },
  );
});

test('multiple-choice options stack several values and stay optional', () => {
  const product = {
    priceCents: '900',
    options: [
      {
        name: 'Bread',
        values: [
          { label: 'White', priceCents: '1200' },
          { label: 'Whole wheat', priceCents: '1400' },
        ],
      },
      {
        name: 'Extras',
        multiple: true,
        values: [
          { label: 'More bread', priceCents: '100' },
          { label: 'More meat', priceCents: '500' },
          { label: 'Pickles', priceCents: null },
        ],
      },
    ],
  };
  assert.deepEqual(
    productOptionSelection(product, {
      Bread: ['White'],
      Extras: ['More meat', 'More bread'],
    }),
    [
      { name: 'Bread', value: 'White', priceCents: '1200' },
      {
        name: 'Extras',
        value: 'More bread',
        priceCents: '100',
        multiple: true,
      },
      {
        name: 'Extras',
        value: 'More meat',
        priceCents: '500',
        multiple: true,
      },
    ],
  );
  // No extras is still a complete order for the required Bread group.
  assert.deepEqual(
    productOptionSelection(product, { Bread: ['White'], Extras: [] }),
    [{ name: 'Bread', value: 'White', priceCents: '1200' }],
  );
  // A missing required single-choice group still blocks the add.
  assert.equal(
    productOptionSelection(product, { Extras: ['More meat'] }),
    null,
  );
  // The price replaces for the single group and adds for the stacked extras.
  const selection = productOptionSelection(product, {
    Bread: ['White'],
    Extras: ['More bread', 'More meat'],
  });
  assert.ok(selection);
  assert.equal(
    selectedUnitPriceCents('900', selection, product.options),
    '1800',
  );
  assert.equal(
    optionChoicesPriceCents(product, {
      Bread: ['White'],
      Extras: ['More bread', 'More meat'],
    }),
    '1800',
  );
  // Extras change the headline as they are ticked, before the pick is complete.
  assert.equal(
    optionChoicesPriceCents(product, { Extras: ['More meat'] }),
    '1400',
  );
  // A single-choice tap replaces, a multiple-choice tap toggles.
  const single = toggleProductOptionChoice(product, {}, 'Bread', 'Whole wheat');
  assert.deepEqual(single.Bread, ['Whole wheat']);
  const opened = toggleProductOptionChoice(
    product,
    single,
    'Extras',
    'More meat',
  );
  assert.deepEqual(opened.Extras, ['More meat']);
  const closed = toggleProductOptionChoice(
    product,
    opened,
    'Extras',
    'More meat',
  );
  assert.deepEqual(closed.Extras, []);
  // Stacked values read as one option name in the cart.
  assert.deepEqual(groupSelectedOptions(selection), [
    {
      name: 'Bread',
      values: [{ name: 'Bread', value: 'White', priceCents: '1200' }],
    },
    {
      name: 'Extras',
      values: [
        {
          name: 'Extras',
          value: 'More bread',
          priceCents: '100',
          multiple: true,
        },
        {
          name: 'Extras',
          value: 'More meat',
          priceCents: '500',
          multiple: true,
        },
      ],
    },
  ]);
  // Optional add-ons never turn the catalogue label into "from" or lower it.
  assert.equal(productHasPricedOptions(product), true);
  assert.equal(productFromPriceCents(product), '1200');
  assert.equal(
    productHasPricedOptions({
      options: [
        {
          name: 'Extras',
          multiple: true,
          values: [{ label: 'More meat', priceCents: '500' }],
        },
      ],
    }),
    false,
  );
  assert.equal(
    productFromPriceCents({
      priceCents: '900',
      options: [
        {
          name: 'Extras',
          multiple: true,
          values: [{ label: 'More meat', priceCents: '500' }],
        },
      ],
    }),
    '900',
  );
});

test('a product whose only options are add-ons can be added unchanged', () => {
  const addOnOnly = {
    priceCents: '900',
    options: [
      {
        name: 'Extras',
        multiple: true,
        values: [
          { label: 'More bread', priceCents: '100' },
          { label: 'Pickles', priceCents: null },
        ],
      },
    ],
  };
  assert.equal(productRequiresOptionChoice({ options: null }), false);
  assert.equal(productRequiresOptionChoice(addOnOnly), false);
  // An empty pick is a complete selection, so the add is allowed.
  assert.deepEqual(productOptionSelection(addOnOnly, { Extras: [] }), []);
  assert.equal(selectedUnitPriceCents('900', [], addOnOnly.options), '900');
  // One required single-choice group makes a value mandatory again.
  assert.equal(
    productRequiresOptionChoice({
      options: [
        { name: 'Size', values: [{ label: 'M', priceCents: null }] },
        ...addOnOnly.options,
      ],
    }),
    true,
  );
});

test('catalog prices say “from” the lowest value price', () => {
  assert.equal(
    productPriceLabel({
      priceCents: '1250',
      currency: 'USD',
      options: null,
    }),
    '$12.50',
  );
  assert.equal(
    productPriceLabel({
      priceCents: '0',
      currency: 'USD',
      options: [
        {
          name: 'Size',
          values: [
            { label: 'Small', priceCents: '1000' },
            { label: 'Medium', priceCents: '1500' },
            { label: 'Large', priceCents: '2000' },
          ],
        },
      ],
    }),
    'from $10.00',
  );
  // An unpriced value can still fall back to the base price.
  assert.equal(
    productPriceLabel({
      priceCents: '900',
      currency: 'USD',
      options: [
        {
          name: 'Size',
          values: [
            { label: 'Small', priceCents: null },
            { label: 'Large', priceCents: '2000' },
          ],
        },
      ],
    }),
    'from $9.00',
  );
  // A pound item is quoted in whole pounds on the catalog card.
  assert.equal(
    productPriceLabel({
      priceCents: '35000000',
      currency: 'LBP',
      options: [
        {
          name: 'Size',
          values: [
            { label: 'Small', priceCents: '25000000' },
            { label: 'Large', priceCents: '35000000' },
          ],
        },
      ],
    }),
    'from LBP\u00A0250,000',
  );
});

test('a sale prints its old price and a whole-percent badge', () => {
  const product = { priceCents: '1500', currency: 'USD', options: null };
  assert.equal(productCompareAtPriceCents(product), null);
  assert.equal(productDiscountPercent(product), null);
  assert.equal(
    productCompareAtPriceCents({
      ...product,
      compareAtPriceCents: '2000',
    }),
    '2000',
  );
  assert.equal(
    productDiscountPercent({ ...product, compareAtPriceCents: '2000' }),
    25,
  );
  // A rounded discount is never 0%: shoppers must see a real badge.
  assert.equal(
    productDiscountPercent({ ...product, compareAtPriceCents: '1505' }),
    1,
  );
  // A stale row cannot advertise a discount that is not one.
  assert.equal(
    productCompareAtPriceCents({
      ...product,
      compareAtPriceCents: '1500',
    }),
    null,
  );
  assert.equal(
    productCompareAtPriceCents({
      ...product,
      compareAtPriceCents: 'not-a-price',
    }),
    null,
  );
  // The badge follows the lowest reachable price, which is what the label shows.
  assert.equal(
    productDiscountPercent({
      priceCents: '0',
      compareAtPriceCents: '2000',
      options: [
        {
          name: 'Size',
          values: [{ label: 'Small', priceCents: '1000' }],
        },
      ],
    }),
    50,
  );
});

test('a linked post only prints an old price above the price it shows', () => {
  assert.equal(linkCompareAtPriceCents('2000', '1500'), '2000');
  assert.equal(linkCompareAtPriceCents('2000', '2000'), null);
  assert.equal(linkCompareAtPriceCents(null, '1500'), null);
  assert.equal(linkCompareAtPriceCents('2000', null), null);
  assert.equal(linkCompareAtPriceCents('free', '1500'), null);
});

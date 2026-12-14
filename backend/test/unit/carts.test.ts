import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Cart,
  CartItem,
  CartStatus,
  Product,
  Store,
} from '../../libs/database/src/entities';
import { CartsService } from '../../apps/api/src/modules/carts/carts.service';

const DAY_MS = 24 * 60 * 60 * 1000;

// A live paid plan keeps the cart entitlement checks (which every route runs)
// happy without touching subscription storage behaviour under test.
const activeSubscription = () => ({
  startsAt: new Date(Date.now() - DAY_MS),
  expiresAt: new Date(Date.now() + 30 * DAY_MS),
  plan: {
    slug: 'starter',
    limits: { enableCart: true, enableWhatsAppCheckout: true },
  },
});

function cartFixture(
  options: {
    cart?: Partial<Cart> | null;
    items?: CartItem[];
    products?: Product[];
    designSettings?: Store['designSettings'];
    showPricesInLbp?: boolean;
    lbpExchangeRate?: number;
  } = {},
) {
  const store = Object.assign(new Store(), {
    id: 'store-1',
    slug: 'shop',
    name: 'Shop',
    ownerId: 'owner-1',
    enableCart: true,
    enableWhatsAppCheckout: true,
    showPricesInLbp: options.showPricesInLbp ?? false,
    currency: 'USD',
    socialMediaLinks: { whatsapp: '9611234567' },
    designSettings: options.designSettings ?? null,
  });
  const products = options.products ?? [];
  const items = [...(options.items ?? [])];
  // The fake keeps the created row so post-mutation reads behave like SQL.
  let stored: Cart | null =
    options.cart === undefined || options.cart === null
      ? null
      : Object.assign(new Cart(), options.cart);
  const calls = {
    cartCreate: 0,
    cartSave: 0,
    cartUpdate: 0,
    itemSave: 0,
    productFind: 0,
    productFindOne: 0,
  };
  const carts = {
    findOne: async () => stored,
    create: (value: Partial<Cart>) => {
      calls.cartCreate++;
      return Object.assign(new Cart(), value);
    },
    save: async (cart: Cart) => {
      calls.cartSave++;
      stored = Object.assign(cart, { id: cart.id || 'cart-new' });
      return stored;
    },
    update: async () => {
      calls.cartUpdate++;
    },
  };
  const productRepo = {
    findOneBy: async () => {
      calls.productFindOne++;
      return products[0] ?? null;
    },
    find: async () => {
      calls.productFind++;
      return products;
    },
  };
  const cartItems = {
    find: async () => items,
    count: async () => items.length,
    findOneBy: async () => null,
    create: (value: Partial<CartItem>) => Object.assign(new CartItem(), value),
    save: async (item: CartItem) => {
      calls.itemSave++;
      if (!items.includes(item)) items.push(item);
      return item;
    },
    remove: async () => undefined,
    delete: async () => undefined,
  };
  const stores = {
    findOneBy: async () => store,
    manager: {
      getRepository: () => ({ find: async () => [activeSubscription()] }),
    },
  };
  const service = new CartsService(
    stores as never,
    productRepo as never,
    carts as never,
    cartItems as never,
    { findOne: async () => null, findOneBy: async () => null } as never,
    {
      findOneBy: async () => ({
        lbpExchangeRate: options.lbpExchangeRate ?? 0,
      }),
    } as never,
  );
  return { service, calls, store, products, items };
}

function product(overrides: Partial<Product> = {}): Product {
  return Object.assign(new Product(), {
    id: 'product-1',
    storeId: 'store-1',
    slug: 'item',
    name: 'Item',
    status: 'active',
    priceCents: '500',
    currency: 'USD',
    stockQuantity: null,
    options: null,
    imageKeys: [],
    ...overrides,
  });
}

function activeCart(overrides: Partial<Cart> = {}): Partial<Cart> {
  return {
    id: 'cart-1',
    storeId: 'store-1',
    currency: 'USD',
    status: CartStatus.ACTIVE,
    expiresAt: new Date(Date.now() + DAY_MS),
    ...overrides,
  };
}

function line(overrides: Partial<CartItem> = {}): CartItem {
  return Object.assign(new CartItem(), {
    id: 'line-1',
    cartId: 'cart-1',
    productId: 'product-1',
    quantity: 1,
    unitPriceCents: '500',
    productName: 'Item',
    productSlug: 'item',
    ...overrides,
  });
}

test('reading a shop with no cart answers an empty cart without a write', async () => {
  const { service, calls } = cartFixture();
  const cart = await service.getCart('shop', undefined, 'visitor-a');
  assert.equal(cart.id, '');
  assert.equal(cart.storeSlug, 'shop');
  assert.equal(cart.storeName, 'Shop');
  assert.equal(cart.itemCount, 0);
  assert.deepEqual(cart.items, []);
  assert.equal(cart.subtotalCents, '0');
  // Browsing must not create a row or refresh an expiry that does not exist.
  assert.equal(calls.cartCreate, 0);
  assert.equal(calls.cartSave, 0);
  assert.equal(calls.cartUpdate, 0);
});

test('an existing cart is served and kept alive by a single update', async () => {
  const items = [line({ quantity: 2 })];
  const { service, calls } = cartFixture({
    cart: activeCart(),
    items,
    products: [product()],
  });
  const cart = await service.getCart('shop', undefined, 'visitor-a');
  assert.equal(cart.id, 'cart-1');
  assert.equal(cart.itemCount, 2);
  assert.equal(cart.subtotalCents, '1000');
  // The seven-day-on-access policy is unchanged: exactly one expiry write.
  assert.equal(calls.cartUpdate, 1);
  assert.equal(calls.cartCreate, 0);
});

test('an expired cart reads as empty instead of being recreated on GET', async () => {
  const { service, calls } = cartFixture({
    cart: activeCart({ expiresAt: new Date(Date.now() - DAY_MS) }),
    items: [line()],
  });
  const cart = await service.getCart('shop', undefined, 'visitor-a');
  assert.equal(cart.id, '');
  assert.deepEqual(cart.items, []);
  assert.equal(calls.cartCreate, 0);
  assert.equal(calls.cartUpdate, 0);
});

test('the first add creates one cart without a redundant expiry update', async () => {
  const { service, calls } = cartFixture({ products: [product()] });
  const cart = await service.addItem(
    'shop',
    { productId: 'product-1', quantity: 1 } as never,
    undefined,
    'visitor-a',
  );
  assert.equal(cart.id, 'cart-new');
  assert.equal(cart.itemCount, 1);
  assert.equal(calls.cartCreate, 1);
  assert.equal(calls.cartSave, 1);
  assert.equal(calls.itemSave, 1);
  // Creation writes its expiry once; only the trailing read extends it.
  assert.equal(calls.cartUpdate, 1);
});

test('the first item decides a new cart currency', async () => {
  const { service } = cartFixture({
    products: [product({ priceCents: '35000000', currency: 'LBP' })],
  });
  const cart = await service.addItem(
    'shop',
    { productId: 'product-1', quantity: 1 } as never,
    undefined,
    'visitor-a',
  );
  // A shop that sells in pounds must not open its cart in dollars.
  assert.equal(cart.currency, 'LBP');
  assert.equal(cart.subtotalCents, '35000000');
  assert.equal(cart.items[0]?.currency, 'LBP');
});

test('an empty cart adopts the currency of its first line', async () => {
  const { service } = cartFixture({
    // A cart left empty by removing every line has not committed to a price.
    cart: activeCart(),
    items: [],
    products: [product({ priceCents: '35000000', currency: 'LBP' })],
  });
  const cart = await service.addItem(
    'shop',
    { productId: 'product-1', quantity: 1 } as never,
    undefined,
    'visitor-a',
  );
  assert.equal(cart.currency, 'LBP');
});

test('a cart with lines refuses an item priced in another currency', async () => {
  const { service } = cartFixture({
    cart: activeCart(),
    items: [line()],
    products: [product({ priceCents: '35000000', currency: 'LBP' })],
  });
  await assert.rejects(
    service.addItem(
      'shop',
      { productId: 'product-1', quantity: 1 } as never,
      undefined,
      'visitor-a',
    ),
    /different currency/u,
  );
});

test('checkout reads each distinct product once across option lines', async () => {
  const items = [
    line({ id: 'line-1', quantity: 2 }),
    line({ id: 'line-2', quantity: 2 }),
  ];
  const { service, calls } = cartFixture({
    cart: activeCart(),
    items,
    products: [product({ stockQuantity: 5 })],
  });
  const result = await service.checkout(
    'shop',
    {
      customerName: 'Sara',
      customerPhone: '9611234567',
      customerNotes: '',
    } as never,
    undefined,
    'visitor-a',
  );
  assert.equal(result.totalCents, '2000');
  assert.equal(result.currency, 'USD');
  assert.match(result.whatsappUrl, /^https:\/\/wa\.me\/9611234567\?text=/u);
  // One read for the product behind both option lines.
  assert.equal(calls.productFind, 1);
  assert.equal(calls.productFindOne, 0);
  // Only the checked-out status write; checkout never extends expiry.
  assert.equal(calls.cartUpdate, 1);
});

test('multiple-choice add-ons are priced into the cart line', async () => {
  const { service } = cartFixture({
    cart: activeCart(),
    items: [],
    products: [
      product({
        priceCents: '900',
        options: [
          {
            name: 'Bread',
            values: [{ label: 'White', priceCents: '1200' }],
          },
          {
            name: 'Extras',
            multiple: true,
            values: [
              { label: 'More bread', priceCents: '100' },
              { label: 'More meat', priceCents: '500' },
            ],
          },
        ],
      }),
    ],
  });
  const cart = await service.addItem(
    'shop',
    {
      productId: 'product-1',
      quantity: 1,
      selectedOptions: [
        { name: 'Bread', value: 'White' },
        { name: 'Extras', value: 'More bread' },
        { name: 'Extras', value: 'More meat' },
      ],
    } as never,
    undefined,
    'visitor-a',
  );
  // 1200 (chosen bread) + 100 + 500 (stacked extras).
  assert.equal(cart.items[0]?.unitPriceCents, '1800');
  assert.deepEqual(cart.items[0]?.selectedOptions, [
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
  ]);
});

test('a shop-wide offer discounts every line and the WhatsApp order', async () => {
  const { service } = cartFixture({
    cart: activeCart(),
    // 5.05 each at 10% off rounds to 4.55; two lines total 9.10 and save 1.00.
    items: [
      line({ id: 'line-1', unitPriceCents: '505', quantity: 1 }),
      line({ id: 'line-2', unitPriceCents: '505', quantity: 1 }),
    ],
    products: [product({ stockQuantity: 5 })],
    designSettings: { offerEnabled: true, offerPercent: 10 },
  });
  const cart = await service.getCart('shop', undefined, 'visitor-offer');
  assert.equal(cart.offerPercent, 10);
  assert.equal(cart.items[0]?.unitPriceCents, '455');
  assert.equal(cart.items[0]?.lineTotalCents, '455');
  assert.equal(cart.subtotalCents, '910');
  assert.equal(cart.discountCents, '100');

  const result = await service.checkout(
    'shop',
    {
      customerName: 'Sara',
      customerPhone: '9611234567',
      customerNotes: '',
    } as never,
    undefined,
    'visitor-offer',
  );
  assert.equal(result.totalCents, '910');
  assert.equal(result.offerPercent, 10);
  assert.equal(result.discountCents, '100');
  assert.match(result.message, /\*Shop sale \(10%\):\* -\$1\.00/u);
  assert.match(result.message, /\*Total:\* \$9\.10/u);
  assert.match(result.message, /• Item x1 = \$4\.55/u);
});

test('a category sale discounts only the selected product categories', async () => {
  const { service } = cartFixture({
    cart: activeCart(),
    items: [
      line({
        id: 'line-a',
        productId: 'product-a',
        productName: 'A',
        unitPriceCents: '505',
      }),
      line({
        id: 'line-b',
        productId: 'product-b',
        productName: 'B',
        unitPriceCents: '505',
      }),
    ],
    products: [
      product({ id: 'product-a', name: 'A', categoryId: 'cat-a' }),
      product({ id: 'product-b', name: 'B', categoryId: 'cat-b' }),
    ],
    designSettings: {
      offerEnabled: true,
      offerPercent: 10,
      offerScope: 'categories',
      offerCategoryIds: ['cat-a'],
    },
  });
  const cart = await service.getCart('shop', undefined, 'visitor-category');
  assert.equal(cart.offerPercent, 10);
  assert.equal(
    cart.items.find((item) => item.productId === 'product-a')?.unitPriceCents,
    '455',
  );
  assert.equal(
    cart.items.find((item) => item.productId === 'product-b')?.unitPriceCents,
    '505',
  );
  assert.equal(cart.subtotalCents, '960');
  assert.equal(cart.discountCents, '50');

  const result = await service.checkout(
    'shop',
    {
      customerName: 'Sara',
      customerPhone: '9611234567',
      customerNotes: '',
    } as never,
    undefined,
    'visitor-category',
  );
  assert.equal(result.totalCents, '960');
  assert.equal(result.offerPercent, 10);
  assert.equal(result.discountCents, '50');
  assert.match(result.message, /• A x1 = \$4\.55/u);
  assert.match(result.message, /• B x1 = \$5\.05/u);
  assert.match(result.message, /\*Shop sale \(10%\):\* -\$0\.50/u);
});

test('an ended sale leaves cart prices untouched', async () => {
  const { service } = cartFixture({
    cart: activeCart(),
    items: [line({ unitPriceCents: '505', quantity: 1 })],
    products: [product({ categoryId: 'cat-a' })],
    designSettings: {
      offerEnabled: true,
      offerPercent: 10,
      offerScope: 'categories',
      offerCategoryIds: ['cat-a'],
      offerEndsAt: '2020-01-01',
    },
  });
  const cart = await service.getCart('shop', undefined, 'visitor-ended-sale');
  assert.equal(cart.offerPercent, 0);
  assert.equal(cart.items[0]?.unitPriceCents, '505');
  assert.equal(cart.discountCents, '0');
});

test('a disabled or malformed offer leaves cart prices untouched', async () => {
  const { service } = cartFixture({
    cart: activeCart(),
    items: [line({ unitPriceCents: '505', quantity: 1 })],
    designSettings: { offerEnabled: false, offerPercent: 10 },
  });
  const cart = await service.getCart('shop', undefined, 'visitor-no-offer');
  assert.equal(cart.offerPercent, 0);
  assert.equal(cart.items[0]?.unitPriceCents, '505');
  assert.equal(cart.subtotalCents, '505');
  assert.equal(cart.discountCents, '0');
});

test('a pound cart prints whole pounds without a pinned .00 tail', async () => {
  const { service } = cartFixture({
    cart: activeCart({ currency: 'LBP' }),
    items: [line({ unitPriceCents: '35000000', quantity: 1 })],
    products: [product({ priceCents: '35000000', currency: 'LBP' })],
  });
  const result = await service.checkout(
    'shop',
    {
      customerName: 'Sara',
      customerPhone: '9611234567',
      customerNotes: '',
    } as never,
    undefined,
    'visitor-a',
  );
  assert.equal(result.totalCents, '35000000');
  // The pound has no everyday subunit, so the owner's order message and the
  // shopfront agree on the same whole-pound amount (Intl uses a non-breaking
  // space between the code and the number).
  assert.match(result.message, /\*Total:\* LBP\u00A0350,000/u);
  assert.doesNotMatch(result.message, /\.00/u);
});

test('a pound cart also prints its dollar total when the owner enables it', async () => {
  const { service } = cartFixture({
    cart: activeCart({ currency: 'LBP' }),
    items: [line({ unitPriceCents: '35000000', quantity: 1 })],
    products: [product({ priceCents: '35000000', currency: 'LBP' })],
    showPricesInLbp: true,
    lbpExchangeRate: 89_500,
  });
  const result = await service.checkout(
    'shop',
    {
      customerName: 'Sara',
      customerPhone: '9611234567',
      customerNotes: '',
    } as never,
    undefined,
    'visitor-a',
  );
  // 350,000 LBP / 89,500 = $3.91, rounded half up to the cent.
  assert.equal(result.totalCents, '35000000');
  assert.equal(result.currency, 'LBP');
  assert.equal(result.secondaryTotal, '$3.91');
  assert.match(result.message, /• Item x1 = LBP\u00A0350,000 \(\$3\.91\)/u);
  assert.match(result.message, /\*Total:\* LBP\u00A0350,000 \(\$3\.91\)/u);
});

test('the converted line stays off when the owner has not enabled it', async () => {
  const { service } = cartFixture({
    cart: activeCart({ currency: 'LBP' }),
    items: [line({ unitPriceCents: '35000000', quantity: 1 })],
    products: [product({ priceCents: '35000000', currency: 'LBP' })],
    lbpExchangeRate: 89_500,
  });
  const result = await service.checkout(
    'shop',
    {
      customerName: 'Sara',
      customerPhone: '9611234567',
      customerNotes: '',
    } as never,
    undefined,
    'visitor-a',
  );
  assert.equal(result.secondaryTotal, null);
  assert.doesNotMatch(result.message, /\$3\.91/u);
});

test('shared stock is still summed across option combinations', async () => {
  const items = [
    line({ id: 'line-1', quantity: 2 }),
    line({ id: 'line-2', quantity: 2 }),
  ];
  const { service, calls } = cartFixture({
    cart: activeCart(),
    items,
    products: [product({ stockQuantity: 3 })],
  });
  await assert.rejects(
    service.checkout(
      'shop',
      { customerName: 'Sara', customerPhone: '9611234567' } as never,
      undefined,
      'visitor-a',
    ),
    /Only 3 of "Item" available/u,
  );
  assert.equal(calls.productFind, 1);
});

test('checkout with no cart is empty without persisting one', async () => {
  const { service, calls } = cartFixture();
  await assert.rejects(
    service.checkout('shop', {} as never, undefined, 'visitor-a'),
    /Cart is empty/u,
  );
  assert.equal(calls.cartCreate, 0);
  assert.equal(calls.cartSave, 0);
  assert.equal(calls.productFind, 0);
});

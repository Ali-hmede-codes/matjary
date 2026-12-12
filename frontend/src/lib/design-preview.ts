import type { Post, Product } from './api.ts';
import type { MenuCategoryGroup } from './storefront.ts';
import type { ShopCartController } from '../hooks/useShopCart.ts';
import type { CartItem, ShopCart } from './cart.ts';

// ---------------------------------------------------------------------------
// Sample shop content for the design studio's live preview
// ---------------------------------------------------------------------------
// The preview must show the real storefront design without asking the API for
// the owner's catalogue on every design tweak. These tiny local fixtures give
// every layout realistic names, prices, descriptions and cropped pictures.
// They never reach a request: the six photos live in frontend/public/preview
// and are cached by the browser after the first layout that paints them.
//
// The preview is decorative sample copy, so product ids and slugs are stable
// fake values and no handler ever writes them anywhere.
const photos = [
  '/preview/photo-1.svg',
  '/preview/photo-2.svg',
  '/preview/photo-3.svg',
  '/preview/photo-4.svg',
  '/preview/photo-5.svg',
  '/preview/photo-6.svg',
] as const;

export const designPreviewLbpRate = 89_500;

/** One of the local preview photos; wraps safely for any count. */
export function previewPhoto(index: number): string {
  const safe = Number.isInteger(index) ? Math.abs(index) : 0;
  return photos[safe % photos.length] ?? photos[0]!;
}

const baseProduct = {
  storeId: 'design-preview-store',
  currency: 'USD',
  categoryId: null,
  categoryName: null,
  tags: [] as string[],
  sortOrder: 0,
  requiresShipping: false,
  status: 'active' as const,
};

function menuProduct(
  index: number,
  name: string,
  description: string,
  priceCents: string,
  category: string,
): Product {
  return {
    ...baseProduct,
    id: `design-preview-menu-${index}`,
    slug: `design-preview-menu-${index}`,
    name,
    description,
    priceCents,
    category,
    stockQuantity: null,
    imageKeys: [previewPhoto(index - 1)],
  };
}

function shopProduct(
  index: number,
  name: string,
  description: string,
  priceCents: string,
  category: string,
  compareAtPriceCents?: string,
): Product {
  return {
    ...baseProduct,
    id: `design-preview-shop-${index}`,
    slug: `design-preview-shop-${index}`,
    name,
    description,
    priceCents,
    category,
    stockQuantity: null,
    imageKeys: [previewPhoto(index - 1)],
    ...(compareAtPriceCents ? { compareAtPriceCents } : {}),
  };
}

const menuProducts: Product[] = [
  menuProduct(
    1,
    'Flat White',
    'Double ristretto, silky steamed milk, a dust of cocoa.',
    '450',
    'Coffee & drinks',
  ),
  menuProduct(
    2,
    'Iced Matcha',
    'Ceremonial matcha shaken over ice with a little honey.',
    '525',
    'Coffee & drinks',
  ),
  menuProduct(
    3,
    'Cold Brew',
    'Steeped overnight, poured over a single clear ice cube.',
    '475',
    'Coffee & drinks',
  ),
  menuProduct(
    4,
    'Pistachio Latte',
    'House pistachio cream folded into a double espresso.',
    '575',
    'Coffee & drinks',
  ),
  menuProduct(
    5,
    'Almond Croissant',
    'Twice-baked, filled with frangipane and toasted almonds.',
    '500',
    'Fresh bakes',
  ),
  menuProduct(
    6,
    'Sourdough Loaf',
    'Naturally leavened, dark crust, open crumb. Baked each morning.',
    '750',
    'Fresh bakes',
  ),
  menuProduct(
    7,
    'Cinnamon Bun',
    'Cardamom dough, brown sugar spirals and a vanilla glaze.',
    '450',
    'Fresh bakes',
  ),
  menuProduct(
    8,
    'Lemon & Thyme Cake',
    'Bright citrus, a little thyme, and a crackling sugar top.',
    '600',
    'Fresh bakes',
  ),
  menuProduct(
    9,
    'Truffle Rigatoni',
    'Slow tomato sugo, mascarpone and a generous shave of truffle.',
    '1800',
    'From the kitchen',
  ),
  menuProduct(
    10,
    'Seasonal Tart',
    'Buttery pastry with the fruit of the week and vanilla cream.',
    '650',
    'From the kitchen',
  ),
  menuProduct(
    11,
    'Halloumi Salad',
    'Griddled halloumi, tomatoes, mint and a lemon dressing.',
    '1200',
    'From the kitchen',
  ),
  menuProduct(
    12,
    'Chicken Pita',
    'Charred chicken, pickled onion and garlic toum in warm pita.',
    '950',
    'From the kitchen',
  ),
];

const shopProducts: Product[] = [
  shopProduct(
    1,
    'Wildflower Honey',
    'Raw wildflower honey from the Bekaa valley, jarred by hand.',
    '1850',
    'New in',
  ),
  shopProduct(
    2,
    'Linen Apron',
    'Stonewashed linen with an adjustable neck strap.',
    '3200',
    'New in',
  ),
  shopProduct(
    3,
    'Ceramic Mug',
    'Hand-thrown stoneware with a speckled glaze; every one unique.',
    '1650',
    'New in',
  ),
  shopProduct(
    4,
    'Extra Virgin Olive Oil',
    'Single-origin, first cold press, 500 ml.',
    '2100',
    'New in',
  ),
  shopProduct(
    5,
    'Fig Jam',
    'Slow-cooked figs with a little lemon and rosemary.',
    '950',
    'Pantry',
  ),
  shopProduct(
    6,
    'Sumac Za’atar',
    'Wild thyme, toasted sesame and tart sumac, blended weekly.',
    '800',
    'Pantry',
  ),
  shopProduct(
    7,
    'Pomegranate Molasses',
    'Reduced pomegranate juice; sweet, sour and deeply dark.',
    '1150',
    'Pantry',
  ),
  shopProduct(
    8,
    'Roasted Almonds',
    'Sea-salted, roasted in small batches every morning.',
    '900',
    'Pantry',
  ),
  shopProduct(
    9,
    'Cedar & Amber Candle',
    'Hand-poured soy wax, a 45-hour burn, in a reusable glass.',
    '2400',
    'Home',
    '2800',
  ),
  shopProduct(
    10,
    'Sea Salt Soap',
    'Cold-pressed olive oil soap with a whisper of sea salt.',
    '1200',
    'Home',
  ),
  shopProduct(
    11,
    'Stoneware Vase',
    'A quiet, matte vase for a few stems or nothing at all.',
    '2800',
    'Home',
  ),
  shopProduct(
    12,
    'Linen Towel',
    'A generous, quick-drying towel that softens with every wash.',
    '2200',
    'Home',
  ),
];

function category(
  index: number,
  key: string,
  name: string,
  count: number,
): MenuCategoryGroup {
  return { key, name, count, imageUrl: previewPhoto(index) };
}

const menuCategories: MenuCategoryGroup[] = [
  category(0, 'coffee', 'Coffee & drinks', 4),
  category(1, 'bakes', 'Fresh bakes', 4),
  category(2, 'kitchen', 'From the kitchen', 4),
];

const shopCategories: MenuCategoryGroup[] = [
  category(2, 'new-in', 'New in', 4),
  category(0, 'pantry', 'Pantry', 4),
  category(3, 'home', 'Home', 4),
];

function postMedia(postNumber: number, imageIndex: number) {
  return {
    id: `design-preview-media-${postNumber}-${imageIndex}`,
    kind: 'image' as const,
    primaryUrl: previewPhoto(imageIndex),
    posterUrl: null,
    width: 800,
    height: 800,
    variants: [],
  };
}

const postTitles = [
  'Morning light',
  'A slower Sunday',
  'Behind the counter',
  'Fresh from the oven',
  'Market day',
  'New in the studio',
];

const posts: Post[] = postTitles.map((title, index) => ({
  id: `design-preview-post-${index + 1}`,
  slug: `design-preview-post-${index + 1}`,
  title,
  description: null,
  publishedAt: new Date(Date.UTC(2026, 10, 6 - index)).toISOString(),
  media: [
    postMedia(index + 1, index),
    ...(index === 1 || index === 4 ? [postMedia(index + 1, index + 2)] : []),
  ],
  engagement: {
    likes: 12 + index * 7,
    views: 90 + index * 31,
    viewerLiked: false,
  },
}));

/**
 * Sample items for one preview section when the preview is showing the owner's
 * real section list. A shop can have many sections while the fixture has only
 * a dozen items, so each section receives a rotating four-item slice: every
 * grid still gets real cards to paint, and no request asks the API for content.
 */
export function previewSectionProducts(
  products: Product[],
  index: number,
): Product[] {
  if (!products.length) return [];
  const safe = Number.isInteger(index) && index > 0 ? index : 0;
  const perSection = Math.min(4, products.length);
  return Array.from(
    { length: perSection },
    (_, offset) => products[(safe * perSection + offset) % products.length]!,
  );
}

export interface DesignPreviewData {
  categories: MenuCategoryGroup[];
  products: Product[];
  posts: Post[];
}

/**
 * The fixtures for one shop type. Menu shops get dishes, retail shops get
 * products, because the preview must exercise the same card shape its real
 * catalogue will.
 */
export function designPreviewData(restaurant: boolean): DesignPreviewData {
  return restaurant
    ? { categories: menuCategories, products: menuProducts, posts }
    : { categories: shopCategories, products: shopProducts, posts };
}

/**
 * A read-only cart for the catalogue cards. The grids consult `cart.cart` for
 * the "in cart" badge and the add/stepper controls; the preview renders sample
 * cards inside `inert`, so none of these handlers can ever run.
 */
export function previewCart(products: Product[]): ShopCartController {
  const cart: ShopCart = {
    id: 'design-preview-cart',
    storeId: 'design-preview-store',
    storeSlug: 'design-preview-shop',
    storeName: 'Design preview',
    currency: products[0]?.currency ?? 'USD',
    items: [] as CartItem[],
    subtotalCents: '0',
    itemCount: 0,
  };
  return {
    open: false,
    setOpen: () => undefined,
    cart,
    busy: false,
    disabled: true,
    loading: false,
    failed: false,
    error: '',
    checkout: undefined,
    flash: undefined,
    add: async () => false,
    update: () => undefined,
    clear: () => undefined,
    prepareCheckout: () => undefined,
    retry: () => undefined,
  } as ShopCartController;
}

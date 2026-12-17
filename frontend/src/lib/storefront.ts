import type {
  Product,
  ProductOptionGroup,
  ProductStatus,
  SelectedProductOption,
  Store,
  StoreCategory,
} from './api';
import {
  designTheme,
  hasSavedDesign,
  normalizeDesign,
  normalizeHexColor,
  saleLabelTheme,
  type CatalogLayout,
} from './design.ts';
export type { CatalogLayout } from './design.ts';
import { contrastColor, safeUrl } from './website.ts';

export type StoreLifecycleStatus =
  'active' | 'offline' | 'archived' | 'trashed' | 'locked';
export type StoreLifecycleAction =
  'active' | 'offline' | 'archived' | 'trashed' | 'restore' | 'delete';
export const storeStatusLabel: Record<StoreLifecycleStatus, string> = {
  active: 'Online',
  offline: 'Off',
  archived: 'Archived',
  trashed: 'In Trash',
  locked: 'Locked · renew to open',
};
export function isCurrentStore(store: { status: StoreLifecycleStatus }) {
  return store.status === 'active' || store.status === 'offline';
}
export function selectOwnerStore<
  T extends { id: string; status: StoreLifecycleStatus; restricted?: boolean },
>(stores: T[], requestedId?: string | null): T | undefined {
  // An invalid explicit address must never silently open a different store's editor.
  return requestedId
    ? stores.find(
        (store) =>
          store.id === requestedId &&
          store.status !== 'trashed' &&
          !store.restricted,
      )
    : stores.find((store) => isCurrentStore(store) && !store.restricted);
}
// Branding uploads must use the shop being edited. Creating a shop here while
// editing would consume another plan slot and attach the image to the wrong shop.
export function resolveStoreUploadTarget(
  store: { id: string } | undefined,
  created: { id: string } | null,
  creating: Promise<string> | null,
  create: () => Promise<string>,
): string | Promise<string> {
  return store?.id ?? created?.id ?? creating ?? create();
}

// The owner panel remounts on every tab change, so the chosen store must be
// remembered per account. Without this the workspace silently fell back to
// the first current store whenever a tab was opened.
const ownerStoreStorageKey = (userId: string) =>
  `matjary:owner-store:${userId}`;
const storeIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

export function readOwnerStoreId(
  storage: Pick<Storage, 'getItem'>,
  userId: string,
): string {
  try {
    const value = storage.getItem(ownerStoreStorageKey(userId))?.trim() ?? '';
    return storeIdPattern.test(value) ? value : '';
  } catch {
    return '';
  }
}

export function rememberOwnerStore(
  storage: Pick<Storage, 'setItem' | 'removeItem'>,
  userId: string,
  storeId: string | null,
) {
  try {
    if (storeId && storeIdPattern.test(storeId))
      storage.setItem(ownerStoreStorageKey(userId), storeId);
    else storage.removeItem(ownerStoreStorageKey(userId));
  } catch {
    // Private browsing can refuse storage; the in-memory choice still works.
  }
}

export function storeLifecycleActions(store: {
  status: StoreLifecycleStatus;
  restricted?: boolean;
}): StoreLifecycleAction[] {
  // A locked shop has one way back: a renewal. No owner lifecycle action is
  // offered, and the API refuses even a stale request.
  if (store.status === 'locked') return [];
  if (store.status === 'trashed') return ['restore', 'delete'];
  if (store.status === 'archived') return ['restore', 'trashed'];
  if (!isCurrentStore(store)) return [];
  return [
    ...(store.status === 'active'
      ? ['offline' as const]
      : store.restricted
        ? []
        : ['active' as const]),
    'archived',
    'trashed',
  ];
}

// Mirrors VERIFICATION_GRACE_DAYS in the backend policy: after the paid month
// ends, the blue tick stays visible for these days while the owner renews.
export const VERIFICATION_GRACE_DAYS = 7;
const VERIFICATION_DAY_MS = 86_400_000;

export function isStoreVerified(
  store?: Pick<Store, 'hasVerificationBadge' | 'verificationBadgeExpiresAt'>,
  now = Date.now(),
): boolean {
  // The API decides eligibility; an expired or invalid timestamp cannot add trust.
  if (store?.hasVerificationBadge !== true) return false;
  if (store.verificationBadgeExpiresAt == null) return true;
  const expiresAt = Date.parse(store.verificationBadgeExpiresAt);
  return (
    Number.isFinite(expiresAt) &&
    expiresAt + VERIFICATION_GRACE_DAYS * VERIFICATION_DAY_MS > now
  );
}

// Storefront pages are prerendered as static shells at `stores/<slug>/index.html`,
// so a plain static host answers the trailing-slash address with 200 and 301s
// the flat one. Links, canonicals, and shares must use the address that answers
// directly, otherwise search engines report the whole catalogue as a redirect.
export function storePath(slug: string): string {
  return `/stores/${encodeURIComponent(slug)}/`;
}

export function storeCategoryPath(
  shopSlug: string,
  categorySlug: string,
): string {
  return `/stores/${encodeURIComponent(shopSlug)}/c/${encodeURIComponent(categorySlug)}/`;
}

/** Shop URL that opens the catalogue tab directly ("All items" links). */
export function storeMenuPath(shopSlug: string): string {
  return `/stores/${encodeURIComponent(shopSlug)}/?view=catalog`;
}

export function storeProductPath(
  shopSlug: string,
  productSlug: string,
): string {
  return `/stores/${encodeURIComponent(shopSlug)}/p/${encodeURIComponent(productSlug)}/`;
}

/** A shop carousel shows one to three unique pictures, in owner order. */
export function carouselSlides(
  images: readonly string[] | null | undefined,
): string[] {
  return [...new Set(images ?? [])].filter(Boolean).slice(0, 3);
}

/** The public shop fields that decide what a link preview looks like. */
export type ShareIdentity = Pick<
  Store,
  'logoKey' | 'bannerKey' | 'name' | 'description' | 'brandColor'
>;

/**
 * A short, stable version of a shop's public identity for social share links.
 *
 * WhatsApp, Facebook and the Android share sheets cache a link preview by the
 * shared page URL. The generated card's own URL changes with the logo, but a
 * cache that already stored the old preview for `/stores/<slug>/` never asks
 * for the new tags. Appending this version makes the owner's next share a new
 * URL, so the crawler fetches the current logo. The clean storefront URL stays
 * canonical and unchanged.
 */
export function shareVersion(shop: ShareIdentity): string {
  const raw = [
    shop.logoKey ?? '',
    shop.bannerKey ?? '',
    shop.name ?? '',
    shop.description ?? '',
    shop.brandColor ?? '',
  ].join('\u0000');
  // FNV-1a: synchronous, dependency-free, and stable across sessions.
  let hash = 2166136261;
  for (const char of raw) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

/** A share path carrying the shop's current preview version. */
export function sharePath(path: string, shop: ShareIdentity): string {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}v=${shareVersion(shop)}`;
}

/**
 * A menu item's address is the shop menu with the item's sheet open. Menu shops
 * have no standalone /p/ page, so internal links use this instead of a redirect.
 */
export function storeMenuItemPath(
  shopSlug: string,
  productSlug: string,
): string {
  return `${storePath(shopSlug)}?item=${encodeURIComponent(productSlug)}`;
}

/** Product link for the shop's own type: a details page or an in-place sheet. */
export function storeItemPath(
  store: Pick<Store, 'slug' | 'storeType'>,
  productSlug: string,
): string {
  return store.storeType === 'restaurant_menu'
    ? storeMenuItemPath(store.slug, productSlug)
    : storeProductPath(store.slug, productSlug);
}

export function storePostPath(shopSlug: string, postSlug: string): string {
  return `/stores/${encodeURIComponent(shopSlug)}/post/${encodeURIComponent(postSlug)}/`;
}

/**
 * Shared post link. Posts inside a shop keep the shop prefix so the crawler
 * rule and the prerendered share shells cover them; a shop-less post uses the
 * platform path.
 */
export function postPath(post: {
  slug: string;
  store?: { slug: string } | null;
}): string {
  return post.store
    ? storePostPath(post.store.slug, post.slug)
    : `/post/${encodeURIComponent(post.slug)}`;
}

export interface StorefrontRoute {
  shopSlug: string;
  categorySlug?: string;
  productSlug?: string;
  postSlug?: string;
}

const routeSlugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/u;

function readRouteSlug(value: string | undefined): string | null {
  if (!value) return null;
  try {
    const slug = decodeURIComponent(value);
    return slug.length <= 191 && routeSlugPattern.test(slug) ? slug : null;
  } catch {
    return null;
  }
}

/**
 * One parser for every storefront URL shape:
 *   /stores/:shop
 *   /stores/:shop/c/:categorySlug
 *   /stores/:shop/p/:productSlug
 *   /stores/:shop/post/:postSlug
 * Anything else belongs to another route and must not render a shop.
 */
export function storefrontRouteFromPath(
  pathname: string,
): StorefrontRoute | null {
  const match =
    /^\/stores\/([^/]+)(?:\/([cp])\/([^/]+)|\/post\/([^/]+))?\/?$/u.exec(
      pathname,
    );
  if (!match?.[1]) return null;
  const shopSlug = readRouteSlug(match[1]);
  if (!shopSlug) return null;
  if (match[4]) {
    const postSlug = readRouteSlug(match[4]);
    return postSlug ? { shopSlug, postSlug } : null;
  }
  if (!match[2]) return { shopSlug };
  const slug = readRouteSlug(match[3]);
  if (!slug) return null;
  return match[2] === 'c'
    ? { shopSlug, categorySlug: slug }
    : { shopSlug, productSlug: slug };
}

/** Platform-level post path used by posts that do not belong to a shop. */
export function postSlugFromPath(pathname: string): string | null {
  const match = /^\/post\/([^/]+)\/?$/u.exec(pathname);
  return match?.[1] ? readRouteSlug(match[1]) : null;
}

// Category rows have no slug column; their unique-per-shop name is the source.
// Non-Latin names get a stable short hash so URLs stay unique instead of
// collapsing into one unreadable "category" path.
function shortNameHash(value: string): string {
  let hash = 2166136261;
  for (const char of value) {
    hash ^= char.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36).padStart(6, '0').slice(0, 6);
}

export function categorySlug(name: string): string {
  const base = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/gu, '');
  return base || `category-${shortNameHash(name.trim() || 'category')}`;
}

export function findCategoryBySlug<
  T extends { id: string; name: string; productCount?: number },
>(categories: T[], slug: string): T | undefined {
  return categories.find((category) => categorySlug(category.name) === slug);
}

const catalogLayouts: readonly CatalogLayout[] = ['list', 'cards', 'compact'];

/**
 * Category order decides the visual rhythm of the shop: 1st section is a menu
 * list, 2nd a photo grid, 3rd a compact price list, then it repeats. Shops with
 * a saved design use their own rhythm instead (see lib/design.ts).
 */
export function catalogLayout(index: number): CatalogLayout {
  const safe = Number.isInteger(index) && index > 0 ? index : 0;
  return catalogLayouts[safe % catalogLayouts.length] ?? 'list';
}

export function storeSlugFromPath(pathname: string): string | null {
  const match = /^\/stores\/([^/]+)\/?$/u.exec(pathname);
  if (!match?.[1]) return null;
  try {
    const slug = decodeURIComponent(match[1]);
    return slug.length <= 191 && /^[a-z0-9]+(-[a-z0-9]+)*$/u.test(slug)
      ? slug
      : null;
  } catch {
    return null;
  }
}

// Bare keys are opaque: encode the entire key and keep the API's media authorization.
export function storeMediaUrl(value: string | null | undefined) {
  if (!value) return undefined;
  if (/^(?:[a-z][a-z\d+.-]*:|\/)/iu.test(value)) return safeUrl(value);
  if (
    /[\s\\?#]/u.test(value) ||
    value.split('/').some((part) => !part || part === '.' || part === '..')
  )
    return undefined;
  return `/api/v1/uploads/${encodeURIComponent(value)}`;
}

// Every processed image exists once per format and width tier (480/1080/1600),
// and its stored key ends with that tier. Small surfaces such as avatars use
// this to ask for the 480px file instead of downloading the full-size logo.
// Unrecognised keys (older rows, external URLs) are returned unchanged, and
// callers keep the stored key as their fallback.
const MEDIA_TIER_KEY = /-(480|1080|1600)\.(avif|webp|jpe?g)$/iu;

export function sizedMediaKey(
  value: string | null | undefined,
  width: 480 | 1080 | 1600,
): string | null {
  if (!value) return null;
  return value.replace(MEDIA_TIER_KEY, `-${width}.$2`);
}

const socialLabels = {
  instagram: 'Instagram',
  facebook: 'Facebook',
  twitter: 'X',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  website: 'Website',
};

export function storeSocialLinks(
  store?: Pick<Store, 'socialMediaLinks' | 'location'>,
) {
  const links = Object.entries(socialLabels).flatMap(([network, label]) => {
    const value = store?.socialMediaLinks?.[network];
    const href = typeof value === 'string' ? safeUrl(value.trim()) : undefined;
    return href ? [{ network, label, href }] : [];
  });
  // Shops saved before the social editor may only have a legacy website.
  if (!links.some((link) => link.network === 'website')) {
    const href = safeUrl(store?.location?.website ?? '');
    if (href) links.push({ network: 'website', label: 'Website', href });
  }
  return links;
}

export function storeMap(location: Store['location']) {
  function coordinate(value: number | string | null | undefined) {
    // MySQL DECIMAL coordinates may arrive as strings; empty values are not zero.
    if (typeof value === 'string' && /^[+-]?\d+(?:\.\d+)?$/u.test(value.trim()))
      value = Number(value);
    return typeof value === 'number' && Number.isFinite(value)
      ? value
      : undefined;
  }

  const latitude = coordinate(location?.latitude);
  const longitude = coordinate(location?.longitude);
  const latitudeLimit = 85.05112878;
  if (
    latitude === undefined ||
    longitude === undefined ||
    Math.abs(latitude) > latitudeLimit ||
    Math.abs(longitude) > 180
  )
    return undefined;

  // Only generate our fixed map provider URL; never frame a shop-supplied URL.
  const params = new URLSearchParams({
    bbox: [
      Math.max(-180, longitude - 0.008),
      Math.max(-latitudeLimit, latitude - 0.005),
      Math.min(180, longitude + 0.008),
      Math.min(latitudeLimit, latitude + 0.005),
    ].join(','),
    layer: 'mapnik',
    marker: `${latitude},${longitude}`,
  });
  return {
    embedUrl: `https://www.openstreetmap.org/export/embed.html?${params}`,
    externalUrl: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`,
  };
}

/** The shop's primary color, falling back to its type's brand default. */
export function storePrimaryColor(
  store: Pick<Store, 'brandColor'> & { storeType?: Store['storeType'] },
): string {
  return (
    normalizeHexColor(store.brandColor) ??
    (store.storeType === 'restaurant_menu' ? '#994a2c' : '#254e40')
  );
}

export function storePresentation(
  store: Pick<Store, 'brandColor'> & {
    storeType?: Store['storeType'];
    designSettings?: Store['designSettings'];
  },
) {
  const restaurant = store.storeType === 'restaurant_menu';
  const primary = storePrimaryColor(store);
  // Shops saved before the design studio keep the exact legacy storefront:
  // only stores with real studio keys get palette, font and layout tokens.
  const design = hasSavedDesign(store.designSettings)
    ? normalizeDesign(store.designSettings)
    : null;
  const designTokens = design ? designTheme(design) : null;
  // Record<string, string> keeps the token bag indexable for tests and pages
  // while each CSS variable stays one plain string.
  const theme: Record<string, string> = {
    '--brand-primary': primary,
    '--brand-secondary': designTokens?.['--brand-secondary'] ?? primary,
    '--brand-surface':
      designTokens?.['--brand-surface'] ?? (restaurant ? '#fffcf5' : '#ffffff'),
    '--brand-ink':
      designTokens?.['--brand-ink'] ?? (restaurant ? '#302820' : '#17231e'),
    '--brand-on-primary': contrastColor(primary),
    ...designTokens,
    // The sale labels follow the shop's brand hue and palette automatically.
    ...(design
      ? saleLabelTheme(primary, design.palette, design.customColors)
      : {}),
  };
  return {
    restaurant,
    label: restaurant ? 'Restaurant & café' : 'Independent shop',
    catalogTabLabel: restaurant ? 'Restaurant' : 'Shop',
    catalogTitle: restaurant ? 'On the menu' : 'The collection',
    catalogAction: restaurant ? 'Explore our menu' : 'Explore the collection',
    design,
    theme,
  };
}

/**
 * Menu shops share as a menu. The menu line leads so preview truncation can
 * never drop the signal; owner copy stays untouched otherwise.
 */
export function menuShareDescription(
  description: string | null | undefined,
  line: string,
): string {
  const clean = description?.trim() ?? '';
  if (/\bmenus?\b/iu.test(clean)) return clean;
  return clean ? `${line} ${clean}` : line;
}

/**
 * Currencies the platform quotes in whole units. The pound has no everyday
 * subunit, so a 350,000 LBP tag should not carry a pinned ".00"; a real
 * fraction keeps its digits, so a label always equals the stored cents.
 */
const WHOLE_UNIT_CURRENCIES = new Set(['LBP']);

export function formatProductPrice(cents: string, currency: string): string {
  if (!/^\d+$/u.test(cents) || !/^[A-Z]{3}$/u.test(currency))
    return 'Contact for price';
  // Prices are BIGINT strings. Format the integer and fraction separately to avoid rounding.
  const amount = BigInt(cents);
  const wholeUnits =
    amount % 100n === 0n && WHOLE_UNIT_CURRENCIES.has(currency);
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: wholeUnits ? 0 : 2,
      maximumFractionDigits: wholeUnits ? 0 : 2,
    })
      .formatToParts(amount / 100n)
      .map((part) =>
        part.type === 'fraction'
          ? (amount % 100n).toString().padStart(2, '0')
          : part.value,
      )
      .join('');
  } catch {
    return 'Contact for price';
  }
}

export function productPriceLabel(
  product: Pick<Product, 'options' | 'priceCents' | 'currency'>,
): string {
  const price = formatProductPrice(
    productFromPriceCents(product),
    product.currency,
  );
  return productHasPricedOptions(product) ? `from ${price}` : price;
}

/**
 * The struck-through "was" price of a product, or null when the item is not on
 * sale. A compare-at amount that is not above what the shopper pays is ignored,
 * so a stale or mistyped row can never advertise a fake discount.
 */
export function productCompareAtPriceCents(
  product: Pick<Product, 'options' | 'priceCents'> & {
    compareAtPriceCents?: string | null;
  },
): string | null {
  return linkCompareAtPriceCents(
    product.compareAtPriceCents,
    productFromPriceCents(product),
  );
}

/** Whole-percent discount for the sale badge; null when the item is not on sale. */
export function productDiscountPercent(
  product: Pick<Product, 'options' | 'priceCents'> & {
    compareAtPriceCents?: string | null;
  },
): number | null {
  const compare = productCompareAtPriceCents(product);
  if (!compare) return null;
  const current = BigInt(productFromPriceCents(product));
  const old = BigInt(compare);
  if (old <= current) return null;
  // A one-cent difference still reads as a real discount, so the floor is 1%.
  const percent = Number(((old - current) * 100n) / old);
  return Math.min(99, Math.max(1, percent));
}

/** A linked post prints its product price, so its old price follows the same rule. */
export function linkCompareAtPriceCents(
  compareAtPriceCents: string | null | undefined,
  priceCents: string | null | undefined,
): string | null {
  if (
    !compareAtPriceCents ||
    !priceCents ||
    !/^\d+$/u.test(compareAtPriceCents) ||
    !/^\d+$/u.test(priceCents)
  )
    return null;
  return BigInt(compareAtPriceCents) > BigInt(priceCents)
    ? compareAtPriceCents
    : null;
}

/**
 * The platform rate for the shop's converted price line, or null when the
 * owner has not turned it on. The name is historical: the line now converts
 * in both directions, from each item's own currency.
 */
export function lbpRateFor(
  lbpExchangeRate: number | null | undefined,
  shop: { showPricesInLbp?: boolean } | null | undefined,
): number | null {
  if (!shop?.showPricesInLbp) return null;
  const rate = lbpExchangeRate ?? 0;
  return Number.isInteger(rate) && rate > 0 && rate <= 10_000_000 ? rate : null;
}

/**
 * Exact pounds for a USD-cent amount, rounded half up. The pound has no
 * subunit in daily use, so the label is a whole number with separators.
 * Display only: the shop still charges at the item's own price.
 */
export function formatLbpPrice(usdCents: string, rate: number): string | null {
  if (!/^\d+$/u.test(usdCents) || !Number.isInteger(rate) || rate <= 0)
    return null;
  const pounds = (BigInt(usdCents) * BigInt(rate) + 50n) / 100n;
  return `${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(pounds)} LBP`;
}

/**
 * Exact USD for an LBP-cent amount, rounded half up to the cent. The platform
 * rate is the number of pounds per dollar, so dollars = pounds / rate.
 * Display only: the shop still charges in pounds.
 */
export function formatUsdFromLbp(
  lbpCents: string,
  rate: number,
): string | null {
  if (!/^\d+$/u.test(lbpCents) || !Number.isInteger(rate) || rate <= 0)
    return null;
  const usdCents = (BigInt(lbpCents) + BigInt(rate) / 2n) / BigInt(rate);
  return formatProductPrice(usdCents.toString(), 'USD');
}

/**
 * The small "other currency" line under a price: LBP under a USD price, or
 * USD under an LBP price. The historical lbp name is kept because the original
 * setting was one-way; the conversion is now two-way and follows the item's
 * own currency, so a mixed catalogue stays readable.
 */
export function lbpPriceLabel(
  cents: string,
  currency: string,
  rate: number | null | undefined,
): string | null {
  if (!rate) return null;
  const code = currency.toUpperCase();
  if (code === 'USD') return formatLbpPrice(cents, rate);
  if (code === 'LBP') return formatUsdFromLbp(cents, rate);
  return null;
}

export function productLbpPriceLabel(
  product: Pick<Product, 'options' | 'priceCents' | 'currency'>,
  rate: number | null | undefined,
): string | null {
  const price = lbpPriceLabel(
    productFromPriceCents(product),
    product.currency,
    rate,
  );
  return price && productHasPricedOptions(product) ? `from ${price}` : price;
}

export function priceInput(value: string): number | null {
  if (value.length > 32 || !/^\d+(?:\.\d{1,2})?$/.test(value.trim()))
    return null;
  const [whole = '0', fraction = ''] = value.trim().split('.');
  const cents = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  return cents <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(cents) : null;
}

export function decimalPrice(cents: string): string {
  if (!/^\d+$/.test(cents)) return '';
  const n = BigInt(cents);
  return `${n / 100n}.${(n % 100n).toString().padStart(2, '0')}`;
}

export function productCategoryLabel(category: string): string {
  return category
    .replace(/_/gu, ' ')
    .replace(/\b\w/gu, (char) => char.toUpperCase());
}

export interface MenuCategoryGroup {
  key: string;
  name: string;
  count: number;
  // Optional card picture. "More items" and image-less categories leave it
  // undefined and the card falls back to its typographic treatment.
  imageUrl?: string | null;
}

export function productCategoryKey(
  product: Pick<Product, 'category' | 'categoryId'>,
): string {
  return product.categoryId ?? product.category ?? '';
}

export function productHasOptions(product: Pick<Product, 'options'>): boolean {
  return Boolean(product.options?.length);
}

/**
 * True when the shopper must answer an option group before adding. A
 * multiple-choice group is an optional add-on: a product whose only groups are
 * multiple-choice can be added exactly as it is, with an empty selection.
 */
export function productRequiresOptionChoice(
  product: Pick<Product, 'options'>,
): boolean {
  return Boolean(product.options?.some((group) => !group.multiple));
}

/**
 * An owner can publish an item as out of stock ("sold out for now") without
 * hiding it, and a zero stock count means the same thing at checkout.
 */
export function productIsOutOfStock(
  product: Pick<Product, 'status' | 'stockQuantity'>,
): boolean {
  return product.status === 'out_of_stock' || product.stockQuantity === 0;
}

/** Owner-facing wording for the product lifecycle, shared by the panel. */
export const productStatusLabel: Record<ProductStatus, string> = {
  draft: 'Draft',
  active: 'Published',
  archived: 'Archived',
  out_of_stock: 'Out of stock',
};

/** True when at least one single-choice value sets its own price. */
export function productHasPricedOptions(
  product: Pick<Product, 'options'>,
): boolean {
  return Boolean(
    product.options?.some(
      (group) =>
        !group.multiple &&
        group.values.some(
          (value) => value.priceCents != null && value.priceCents !== '0',
        ),
    ),
  );
}

/**
 * Lowest price a shopper can reach. Priced single-choice values are candidates
 * and the base price stays reachable while one is unpriced. Multiple-choice
 * prices are optional add-ons, so choosing none never raises the minimum.
 */
export function productFromPriceCents(
  product: Pick<Product, 'options' | 'priceCents'>,
): string {
  let lowest: bigint | null = null;
  let allPriced = (product.options ?? []).some((group) => !group.multiple);
  for (const group of product.options ?? []) {
    if (group.multiple) continue;
    for (const value of group.values) {
      if (value.priceCents && /^\d+$/u.test(value.priceCents)) {
        const cents = BigInt(value.priceCents);
        if (lowest === null || cents < lowest) lowest = cents;
      } else {
        allPriced = false;
      }
    }
  }
  if (lowest === null) return product.priceCents;
  if (!allPriced && /^\d+$/u.test(product.priceCents)) {
    const base = BigInt(product.priceCents);
    if (base < lowest) lowest = base;
  }
  return lowest.toString();
}

/**
 * A chosen single-choice value replaces the product's base price; a chosen
 * multiple-choice value adds its price. Legacy callers without the product's
 * groups keep the replace-only behaviour.
 */
export function selectedUnitPriceCents(
  basePriceCents: string,
  options?: readonly SelectedProductOption[] | null,
  productOptions?: readonly ProductOptionGroup[] | null,
): string {
  const priced = (options ?? []).filter(
    (option) => option.priceCents && /^\d+$/u.test(option.priceCents),
  );
  if (!priced.length) return basePriceCents;
  if (!productOptions) return priced[0]!.priceCents!;
  const multipleNames = new Set(
    productOptions
      .filter((group) => group.multiple)
      .map((group) => group.name.toLocaleLowerCase('en-US')),
  );
  let absolute: bigint | null = null;
  let extra = 0n;
  for (const option of priced) {
    const price = BigInt(option.priceCents!);
    if (multipleNames.has(option.name.toLocaleLowerCase('en-US')))
      extra += price;
    else if (absolute === null) absolute = price;
  }
  if (absolute === null && !/^\d+$/u.test(basePriceCents))
    return basePriceCents;
  return ((absolute ?? BigInt(basePriceCents)) + extra).toString();
}

/**
 * The current price for the values chosen so far, even before every required
 * single choice is made. The product page uses it to update the headline while
 * the shopper is still picking.
 */
export function optionChoicesPriceCents(
  product: Pick<Product, 'priceCents' | 'options'>,
  chosen: Record<string, readonly string[] | undefined>,
): string {
  let absolute: bigint | null = null;
  let extra = 0n;
  for (const group of product.options ?? []) {
    const labels = chosen[group.name] ?? [];
    if (!labels.length) continue;
    for (const value of group.values) {
      if (!labels.includes(value.label)) continue;
      if (!value.priceCents || !/^\d+$/u.test(value.priceCents)) continue;
      const price = BigInt(value.priceCents);
      if (group.multiple) extra += price;
      else if (absolute === null) absolute = price;
    }
  }
  if (!/^\d+$/u.test(product.priceCents)) {
    return absolute?.toString() ?? product.priceCents;
  }
  return ((absolute ?? BigInt(product.priceCents)) + extra).toString();
}

/**
 * One entry per option name, with every selected value in product order. A
 * multiple-choice group contributes several values under one name, so the cart
 * reads "Extras: More bread, More meat" instead of repeating the name.
 */
export function groupSelectedOptions(
  options?: readonly SelectedProductOption[] | null,
): { name: string; values: SelectedProductOption[] }[] {
  const grouped = new Map<string, SelectedProductOption[]>();
  for (const option of options ?? []) {
    const values = grouped.get(option.name) ?? [];
    values.push(option);
    grouped.set(option.name, values);
  }
  return [...grouped.entries()].map(([name, values]) => ({ name, values }));
}

/** Stable signature that separates cart lines sharing a product. */
export function selectedOptionsKey(
  options?: readonly SelectedProductOption[] | null,
): string {
  return options?.length
    ? JSON.stringify(
        options.map((option) => [
          option.name,
          option.value,
          option.priceCents ?? '',
        ]),
      )
    : '';
}

/**
 * The fast default for a product's option sheet: the first value of every
 * single-choice group, and no extra for multiple-choice groups. A shopper who
 * wants the usual order can add in one tap, and a first value with its own
 * price updates the total before any interaction.
 */
export function defaultProductOptionChoices(
  product: Pick<Product, 'options'>,
): Record<string, string[]> {
  // fromEntries keeps every owner-supplied name (even "__proto__") an own data
  // property instead of touching the object's prototype.
  return Object.fromEntries(
    (product.options ?? []).flatMap((group) => {
      if (group.multiple) return [[group.name, [] as string[]]];
      const first = group.values[0];
      return first ? [[group.name, [first.label]]] : [];
    }),
  );
}

/**
 * Returns the chosen values in product/value order, or null while a required
 * single-choice group is unanswered. A multiple-choice group with no pick is
 * simply no extra, so it never blocks the add.
 */
export function productOptionSelection(
  product: Pick<Product, 'options'>,
  chosen: Record<string, readonly string[] | undefined>,
): SelectedProductOption[] | null {
  const groups = product.options ?? [];
  if (!groups.length) return null;
  const selection: SelectedProductOption[] = [];
  for (const group of groups) {
    const labels = chosen[group.name] ?? [];
    if (group.multiple) {
      for (const value of group.values)
        if (labels.includes(value.label))
          selection.push({
            name: group.name,
            value: value.label,
            priceCents: value.priceCents,
            multiple: true,
          });
      continue;
    }
    const only = labels.length === 1 ? labels[0] : undefined;
    const value = only
      ? group.values.find((entry) => entry.label === only)
      : undefined;
    if (!value) return null;
    selection.push({
      name: group.name,
      value: value.label,
      priceCents: value.priceCents,
    });
  }
  return selection;
}

/**
 * One tap on an option value. A single-choice group replaces its value; a
 * multiple-choice group toggles it, because extras are optional and stack.
 */
export function toggleProductOptionChoice(
  product: Pick<Product, 'options'>,
  chosen: Record<string, string[]>,
  groupName: string,
  label: string,
): Record<string, string[]> {
  const group = (product.options ?? []).find(
    (entry) => entry.name === groupName,
  );
  const current = chosen[groupName] ?? [];
  const known = group?.values.some((value) => value.label === label);
  if (!group || !known) return { ...chosen, [groupName]: [...current] };
  const next = group.multiple
    ? current.includes(label)
      ? current.filter((value) => value !== label)
      : [...current, label]
    : [label];
  return { ...chosen, [groupName]: next };
}

/** Live input helper: keeps a trailing dash while the owner is still typing. */
export function slugDraft(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/gu, '-')
    .replace(/-{2,}/gu, '-')
    .slice(0, 191);
}

export function normalizeSlug(value: string): string {
  return slugDraft(value).replace(/^-+|-+$/gu, '');
}

export function productCategoryName(
  product: Pick<Product, 'category' | 'categoryName'>,
): string {
  return (
    product.categoryName?.trim() || productCategoryLabel(product.category ?? '')
  );
}

export function categoryIndexGroups(
  categories: (Pick<
    StoreCategory,
    'id' | 'name' | 'productCount' | 'imageKey' | 'imageUrl'
  > & { sortOrder?: number })[],
  uncategorized = 0,
): MenuCategoryGroup[] {
  // The API already answers in the owner's order, but the menu chips are the
  // one place where a cached or reordered payload is obvious, so the saved
  // position is applied again here. A missing position keeps the given order.
  const ordered = categories.some((category) => category.sortOrder != null)
    ? [...categories].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    : categories;
  const seen = new Set<string>();
  const groups: MenuCategoryGroup[] = [];
  for (const category of ordered) {
    const key = category.id?.trim();
    const name = category.name?.trim();
    if (!key || !name || seen.has(key)) continue;
    seen.add(key);
    const count = Math.max(0, category.productCount ?? 0);
    // An uploaded picture wins; the legacy link is a fallback for cards made
    // before uploads existed.
    const uploaded = storeMediaUrl(category.imageKey);
    if (count > 0)
      groups.push({
        key,
        name,
        count,
        imageUrl: uploaded ?? (category.imageUrl?.trim() || null),
      });
  }
  // Older products without a category row must stay reachable from the index.
  if (uncategorized > 0)
    groups.push({
      key: 'uncategorized',
      name: 'More items',
      count: uncategorized,
    });
  return groups;
}

/**
 * Merge the owner's ordered category list with the categories actually carried
 * by the loaded products. The API order wins so a menu reads the way its owner
 * arranged it; products without a category row still get a group of their own,
 * and empty categories are dropped because an empty menu section is noise.
 */
export function menuCategoryGroups(
  products: Pick<Product, 'category' | 'categoryId' | 'categoryName'>[],
  categories: Pick<StoreCategory, 'id' | 'name'>[] = [],
): MenuCategoryGroup[] {
  const groups = new Map<string, MenuCategoryGroup>();
  for (const category of categories) {
    const key = category.id?.trim();
    const name = category.name?.trim();
    if (!key || !name || groups.has(key)) continue;
    groups.set(key, { key, name, count: 0 });
  }
  for (const product of products) {
    const key = productCategoryKey(product);
    const group = groups.get(key);
    if (group) group.count += 1;
    else
      groups.set(key, {
        key,
        name: productCategoryName(product) || 'Other items',
        count: 1,
      });
  }
  return [...groups.values()].filter((group) => group.count > 0);
}

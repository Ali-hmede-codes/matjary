import type { DesignSettings } from './entities';

/**
 * A shop sale is a single whole-percent discount the owner sets in the design
 * studio. It is public storefront content, so it lives inside the saved design
 * JSON instead of its own table: one row already travels with the shop and the
 * cart, and disabling the sale is one design save.
 *
 * A sale applies either to the whole shop or to one or more of the shop's
 * categories. The category ids are validated against the owner's categories
 * before they are stored; the cart resolves each line's product category on
 * the read, so an old cart line can never escape a newly scoped sale.
 *
 * The bounds keep the promotion legible. A 0% sale is not a sale, and a
 * checkout at 91% off is far more likely a typo than a real campaign.
 */
export const SHOP_OFFER_MIN_PERCENT = 1;
export const SHOP_OFFER_MAX_PERCENT = 90;
export const SHOP_OFFER_DEFAULT_PERCENT = 10;
/** Bounds shared by the DTO and the stored JSON copy; the coupon has one line. */
export const SHOP_OFFER_TITLE_MAX_LENGTH = 48;
export const SHOP_OFFER_NOTE_MAX_LENGTH = 120;
/** Upper bound for the category multi-select; the studio lists only real rows. */
export const SHOP_OFFER_CATEGORY_LIMIT = 200;

export type ShopOfferScope = 'all' | 'categories';

export interface ShopOfferSettings {
  percent: number;
  scope: ShopOfferScope;
  categoryIds: string[];
  /** Calendar day (YYYY-MM-DD) the sale ends, or null for an open-ended sale. */
  endsAt: string | null;
}

/** A real calendar day in YYYY-MM-DD form, or null for malformed/empty input. */
export function validOfferEndsAt(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value))
    return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : null;
}

/**
 * The live sale, or null when disabled, malformed, expired, or configured for
 * categories without any category. A categories-scoped sale with no ids must
 * never silently widen into a shop-wide sale.
 */
export function shopOffer(
  settings: DesignSettings | null | undefined,
  now: Date = new Date(),
): ShopOfferSettings | null {
  if (!settings?.offerEnabled) return null;
  const value = settings.offerPercent;
  const percent =
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= SHOP_OFFER_MIN_PERCENT &&
    value <= SHOP_OFFER_MAX_PERCENT
      ? value
      : 0;
  if (!percent) return null;
  const endsAt = validOfferEndsAt(settings.offerEndsAt);
  // A date-only end is inclusive: the sale runs through that calendar day.
  if (endsAt && endsAt < now.toISOString().slice(0, 10)) return null;
  const scope: ShopOfferScope =
    settings.offerScope === 'categories' ? 'categories' : 'all';
  const categoryIds =
    scope === 'categories' && Array.isArray(settings.offerCategoryIds)
      ? [
          ...new Set(
            settings.offerCategoryIds.filter(
              (id): id is string =>
                typeof id === 'string' && id.trim().length > 0,
            ),
          ),
        ].slice(0, SHOP_OFFER_CATEGORY_LIMIT)
      : [];
  if (scope === 'categories' && categoryIds.length === 0) return null;
  return { percent, scope, categoryIds, endsAt };
}

/** The whole-percent sale in force, or 0 when there is no live sale. */
export function shopOfferPercent(
  settings: DesignSettings | null | undefined,
  now: Date = new Date(),
): number {
  return shopOffer(settings, now)?.percent ?? 0;
}

/**
 * The sale percentage for one product category: all of it for a shop-wide
 * sale, only matching categories for a scoped one, and 0 for an uncategorized
 * item when the owner picked categories.
 */
export function shopOfferForCategory(
  offer: ShopOfferSettings | null | undefined,
  categoryId: string | null | undefined,
): number {
  if (!offer) return 0;
  if (offer.scope === 'all') return offer.percent;
  return categoryId && offer.categoryIds.includes(categoryId)
    ? offer.percent
    : 0;
}

/**
 * Apply a whole-percent offer to a cent amount, rounded half up to the cent.
 *
 * Cart money stays integer cents: the percentage never touches a float. A
 * malformed row or a store without an offer returns the original amount, so a
 * stale cart line can never crash a cart page.
 */
export function applyShopOfferCents(cents: string, percent: number): string {
  if (!/^\d+$/u.test(cents)) return cents;
  if (!Number.isInteger(percent) || percent < SHOP_OFFER_MIN_PERCENT)
    return cents;
  const safe = Math.min(percent, SHOP_OFFER_MAX_PERCENT);
  const base = BigInt(cents);
  return ((base * BigInt(100 - safe) + 50n) / 100n).toString();
}

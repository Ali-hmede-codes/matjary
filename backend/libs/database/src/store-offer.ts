import type { DesignSettings } from './entities';

/**
 * A shop-wide offer is a single whole-percent discount the owner sets in the
 * design studio. It is public storefront content, so it lives inside the saved
 * design JSON instead of its own table: one row already travels with the shop
 * and the cart, and disabling the offer is one design save.
 *
 * The bounds keep the promotion legible. A 0% offer is not an offer, and a
 * checkout at 91% off is far more likely a typo than a real campaign.
 */
export const SHOP_OFFER_MIN_PERCENT = 1;
export const SHOP_OFFER_MAX_PERCENT = 90;
export const SHOP_OFFER_DEFAULT_PERCENT = 10;
/** Bounds shared by the DTO and the stored JSON copy; the banner has one line. */
export const SHOP_OFFER_TITLE_MAX_LENGTH = 48;
export const SHOP_OFFER_NOTE_MAX_LENGTH = 120;

/** A valid whole-percent offer, or 0 when the row is malformed or disabled. */
export function shopOfferPercent(
  settings: DesignSettings | null | undefined,
): number {
  if (!settings?.offerEnabled) return 0;
  const value = settings.offerPercent;
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= SHOP_OFFER_MIN_PERCENT &&
    value <= SHOP_OFFER_MAX_PERCENT
    ? value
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

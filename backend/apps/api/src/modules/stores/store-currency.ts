import { ConflictException } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Product, WebsiteSettings, readProductOptions } from '@app/database';

// The two currencies a shop may use in Lebanon. Item rows keep their own
// `currency` column for historical/imported data, but the shop's main currency
// is the one the editor and the storefront use.
export const SHOP_CURRENCIES = ['USD', 'LBP'] as const;
export type ShopCurrency = (typeof SHOP_CURRENCIES)[number];

export const SHOP_CURRENCY_UNSUPPORTED_CODE = 'SHOP_CURRENCY_UNSUPPORTED_ITEMS';
export const SHOP_CURRENCY_RATE_REQUIRED_CODE = 'SHOP_CURRENCY_RATE_REQUIRED';

/** Client-visible codes: the settings screen explains each refusal. */
export function isShopCurrency(value: unknown): value is ShopCurrency {
  return value === 'USD' || value === 'LBP';
}

/**
 * Convert a cent amount between the two shop currencies at the platform rate
 * (pounds per dollar). USD cents scale by the rate directly; LBP cents divide
 * by it, rounded half up to the dollar cent.
 */
export function convertShopPriceCents(
  cents: string,
  from: ShopCurrency,
  to: ShopCurrency,
  rate: number,
): string {
  if (from === to) return cents;
  const amount = BigInt(cents);
  if (from === 'USD') return (amount * BigInt(rate)).toString();
  return ((amount + BigInt(rate) / 2n) / BigInt(rate)).toString();
}

/**
 * Rewrite one item's prices into the target currency. Options keep their own
 * priced values, and an old "was" price is dropped if rounding no longer
 * leaves it above the new price (a discount that is not a discount).
 */
export function convertProductPrices(
  product: Product,
  target: ShopCurrency,
  rate: number,
): void {
  if (!isShopCurrency(product.currency) || product.currency === target) return;
  const from = product.currency;
  product.priceCents = convertShopPriceCents(
    product.priceCents,
    from,
    target,
    rate,
  );
  if (product.compareAtPriceCents) {
    const compare = convertShopPriceCents(
      product.compareAtPriceCents,
      from,
      target,
      rate,
    );
    product.compareAtPriceCents =
      BigInt(compare) > BigInt(product.priceCents) ? compare : null;
  }
  const options = product.options;
  if (options?.length) {
    product.options =
      readProductOptions(options)?.map((group) => ({
        ...group,
        values: group.values.map((value) =>
          value.priceCents
            ? {
                ...value,
                priceCents: convertShopPriceCents(
                  value.priceCents,
                  from,
                  target,
                  rate,
                ),
              }
            : value,
        ),
      })) ?? null;
  }
  product.currency = target;
}

/**
 * Convert every item of a shop that is not already in the target currency.
 * Runs inside the owner's store transaction; the owner row and the shop row
 * are locked there, so no product update can race the conversion.
 *
 * Returns how many items were rewritten. A shop with nothing to convert needs
 * no platform rate; a shop with items in another currency is refused instead of
 * silently mislabeling their prices.
 */
export async function convertStoreCurrency(
  manager: EntityManager,
  storeId: string,
  target: ShopCurrency,
): Promise<number> {
  const products = await manager.find(Product, { where: { storeId } });
  const pending = products.filter((product) => product.currency !== target);
  if (!pending.length) return 0;

  for (const product of pending) {
    if (!isShopCurrency(product.currency)) {
      throw new ConflictException({
        code: SHOP_CURRENCY_UNSUPPORTED_CODE,
        message:
          'Some items are priced in another currency. Save them in USD or LBP before changing the shop currency.',
      });
    }
  }

  const settings = await manager
    .getRepository(WebsiteSettings)
    .findOneBy({ id: 1 });
  const rate = settings?.lbpExchangeRate ?? 0;
  if (!Number.isInteger(rate) || rate <= 0) {
    throw new ConflictException({
      code: SHOP_CURRENCY_RATE_REQUIRED_CODE,
      message:
        'The platform LBP rate is not set, so item prices cannot be converted.',
    });
  }

  for (const product of pending) convertProductPrices(product, target, rate);
  // Keep the transaction's statement count bounded for large catalogues.
  for (let index = 0; index < pending.length; index += 200) {
    await manager.save(pending.slice(index, index + 200));
  }
  return pending.length;
}

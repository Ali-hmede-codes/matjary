import {
  Cart,
  CartItem,
  CartStatus,
  Store,
  applyShopOfferCents,
  shopOfferForCategory,
  shopOfferPercent,
  type SelectedProductOption,
  type ShopOfferSettings,
} from '@app/database';

export class CartItemResponseDto {
  id!: string;
  productId!: string;
  productName!: string;
  productSlug!: string;
  quantity!: number;
  unitPriceCents!: string; // BIGINT stays as string
  currency!: string;
  notes!: string | null;
  selectedOptions!: SelectedProductOption[] | null;
  lineTotalCents!: string; // quantity * unitPriceCents
  createdAt!: Date;
  updatedAt!: Date;
}

export class CartResponseDto {
  // Empty string until the first mutation persists a row; clients never use
  // this id, and lines keep their own ids.
  id!: string;
  storeId!: string;
  storeSlug!: string;
  storeName!: string;
  storeWhatsApp?: string | null;
  currency!: string;
  status!: CartStatus;
  customerNotes!: string | null;
  items!: CartItemResponseDto[];
  // The total the shopper pays: every line after the shop-wide offer.
  subtotalCents!: string;
  // The offer in force when this cart was read, and the money it saved. Both
  // stay explicit so the cart can show the saving instead of a mystery total.
  offerPercent!: number;
  discountCents!: string;
  itemCount!: number;
  expiresAt!: Date | null;
  createdAt!: Date | null;
  updatedAt!: Date | null;
}

export class CheckoutResponseDto {
  whatsappUrl!: string;
  message!: string;
  totalCents!: string;
  currency!: string;
  // The offer that shaped this total, so the confirmation can name it.
  offerPercent!: number;
  discountCents!: string;
  // The total in the other currency when the shop shows a converted price;
  // null keeps the order message in the cart's own currency.
  secondaryTotal!: string | null;
  branchId!: string | null;
  branchName!: string | null;
}

export function toCartItemResponseDto(
  item: CartItem,
  cartCurrency: string,
  offerPercent = 0,
): CartItemResponseDto {
  // The stored unit price is the price at the time the line was added; the
  // sale in force for this line is applied on every read so enabling or ending
  // it moves the cart consistently without rewriting snapshots. A category
  // sale passes 0 for lines outside its categories.
  const unitPrice = BigInt(
    applyShopOfferCents(item.unitPriceCents, offerPercent),
  );
  const lineTotal = unitPrice * BigInt(item.quantity);
  return {
    id: item.id,
    productId: item.productId,
    productName: item.productName,
    productSlug: item.productSlug,
    quantity: item.quantity,
    unitPriceCents: unitPrice.toString(),
    // A cart is totalled in one currency, so every line reports it.
    currency: cartCurrency,
    notes: item.notes,
    selectedOptions: item.selectedOptions
      ? item.selectedOptions.map((option) => ({
          name: option.name,
          value: option.value,
          priceCents: option.priceCents
            ? applyShopOfferCents(option.priceCents, offerPercent)
            : null,
          ...(option.multiple ? { multiple: true } : {}),
        }))
      : null,
    lineTotalCents: lineTotal.toString(),
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  };
}

/**
 * What a visitor sees before the first real write. Reading a cart must not
 * create a database row, so a shop with no cart yet answers with this empty
 * shape; the first mutation persists the cart and its expiry.
 */
export function emptyCartResponseDto(
  store: Store,
  storeSlug: string,
  storeWhatsApp: string | null,
): CartResponseDto {
  return {
    id: '',
    storeId: store.id,
    storeSlug,
    storeName: store.name,
    storeWhatsApp,
    // No row exists yet, so no currency is committed: the first line added
    // decides it. This value only shapes an empty cart, which shows no amount.
    currency: 'USD',
    status: CartStatus.ACTIVE,
    customerNotes: null,
    items: [],
    subtotalCents: '0',
    offerPercent: shopOfferPercent(store.designSettings),
    discountCents: '0',
    itemCount: 0,
    expiresAt: null,
    createdAt: null,
    updatedAt: null,
  };
}

export function toCartResponseDto(
  cart: Cart,
  storeSlug: string,
  storeName: string,
  storeWhatsApp: string | null,
  items: CartItem[],
  offer: ShopOfferSettings | null = null,
  categoryByProductId: ReadonlyMap<string, string | null> = new Map(),
): CartResponseDto {
  // Discount each line first, then add the discounted lines up. The cart's
  // showed lines always match the total exactly: no line-by-line rounding can
  // drift from the amount in the owner's WhatsApp message. A category sale
  // only changes the lines whose current product category is selected.
  const percentFor = (item: CartItem) =>
    shopOfferForCategory(offer, categoryByProductId.get(item.productId));
  let baseSubtotal = BigInt(0);
  let subtotal = BigInt(0);
  for (const item of items) {
    baseSubtotal += BigInt(item.unitPriceCents) * BigInt(item.quantity);
    subtotal +=
      BigInt(applyShopOfferCents(item.unitPriceCents, percentFor(item))) *
      BigInt(item.quantity);
  }
  const discount = baseSubtotal - subtotal;

  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return {
    id: cart.id,
    storeId: cart.storeId,
    storeSlug,
    storeName,
    storeWhatsApp,
    currency: cart.currency,
    status: cart.status,
    customerNotes: cart.customerNotes,
    items: items.map((item) =>
      toCartItemResponseDto(item, cart.currency, percentFor(item)),
    ),
    subtotalCents: subtotal.toString(),
    offerPercent: offer?.percent ?? 0,
    discountCents: discount.toString(),
    itemCount,
    expiresAt: cart.expiresAt,
    createdAt: cart.createdAt,
    updatedAt: cart.updatedAt,
  };
}

/**
 * Currencies quoted in whole units. A pound price has no everyday subunit, so
 * a pinned ".00" would disagree with the shopfront's own LBP tag; a real
 * fraction keeps its digits, so the message still matches the stored amount.
 */
const WHOLE_UNIT_CURRENCIES = new Set(['LBP']);

export function formatCurrency(cents: string, currency: string): string {
  const amount = Number(cents) / 100;
  const wholeUnits =
    Number.isInteger(amount) && WHOLE_UNIT_CURRENCIES.has(currency);
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: wholeUnits ? 0 : 2,
  }).format(amount);
}

/**
 * Exact pounds for a USD-cent amount, rounded half up. The pound has no
 * subunit in daily use, so the label stays a whole number with separators.
 * Display only: cart and order arithmetic remain in the cart's own currency.
 */
export function formatLbpCurrency(usdCents: string, rate: number): string {
  const pounds = (BigInt(usdCents) * BigInt(rate) + 50n) / 100n;
  return `${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(pounds)} LBP`;
}

/**
 * The other-currency amount for an order message: pounds when the cart is in
 * dollars, dollars when the cart is in pounds. Other currencies stay in their
 * single amount, exactly as before the two-way display existed.
 */
export function formatSecondaryCurrency(
  cents: string,
  currency: string,
  rate: number,
): string | null {
  if (!Number.isInteger(rate) || rate <= 0 || !/^\d+$/u.test(cents))
    return null;
  const code = currency.toUpperCase();
  if (code === 'USD') return formatLbpCurrency(cents, rate);
  if (code === 'LBP') {
    // The platform rate is pounds per dollar, so dollars = pounds / rate.
    const usdCents = (BigInt(cents) + BigInt(rate) / 2n) / BigInt(rate);
    return formatCurrency(usdCents.toString(), 'USD');
  }
  return null;
}

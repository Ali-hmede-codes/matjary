import {
  Cart,
  CartItem,
  CartStatus,
  Store,
  type SelectedProductOption,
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
  subtotalCents!: string;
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
  // Exact LBP total when the shop displays pounds; null keeps the message in USD.
  lbpTotal!: string | null;
  branchId!: string | null;
  branchName!: string | null;
}

export function toCartItemResponseDto(
  item: CartItem,
  cartCurrency: string,
): CartItemResponseDto {
  const unitPrice = BigInt(item.unitPriceCents);
  const lineTotal = unitPrice * BigInt(item.quantity);
  return {
    id: item.id,
    productId: item.productId,
    productName: item.productName,
    productSlug: item.productSlug,
    quantity: item.quantity,
    unitPriceCents: item.unitPriceCents,
    // A cart is totalled in one currency, so every line reports it.
    currency: cartCurrency,
    notes: item.notes,
    selectedOptions: item.selectedOptions
      ? item.selectedOptions.map((option) => ({
          name: option.name,
          value: option.value,
          priceCents: option.priceCents ?? null,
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
): CartResponseDto {
  const subtotal = items.reduce((sum, item) => {
    return sum + BigInt(item.unitPriceCents) * BigInt(item.quantity);
  }, BigInt(0));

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
    items: items.map((item) => toCartItemResponseDto(item, cart.currency)),
    subtotalCents: subtotal.toString(),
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
 * Display only: cart and order arithmetic remain in USD cents.
 */
export function formatLbpCurrency(usdCents: string, rate: number): string {
  const pounds = (BigInt(usdCents) * BigInt(rate) + 50n) / 100n;
  return `${new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(pounds)} LBP`;
}

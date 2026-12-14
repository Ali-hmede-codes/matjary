import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
  ServiceUnavailableException,
  BadRequestException,
  HttpException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull, In } from 'typeorm';
import {
  Store,
  StoreBranch,
  Product,
  ProductStatus,
  Cart,
  CartItem,
  CartStatus,
  effectiveLimits,
  publicWhere,
  normalizeSelectedOptions,
  readProductOptions,
  resolveOptionUnitPriceCents,
  selectedOptionsKey,
  applyShopOfferCents,
  shopOffer,
  shopOfferForCategory,
  type ShopOfferSettings,
  WebsiteSettings,
} from '@app/database';
import { AddToCartDto } from './dto/add-to-cart.dto';
import { UpdateCartItemDto } from './dto/update-cart-item.dto';
import { CheckoutDto } from './dto/checkout.dto';
import {
  CartResponseDto,
  CheckoutResponseDto,
  emptyCartResponseDto,
  toCartResponseDto,
  formatCurrency,
  formatSecondaryCurrency,
} from './dto/cart-response.dto';

@Injectable()
export class CartsService {
  constructor(
    @InjectRepository(Store)
    private readonly stores: Repository<Store>,
    @InjectRepository(Product)
    private readonly products: Repository<Product>,
    @InjectRepository(Cart)
    private readonly carts: Repository<Cart>,
    @InjectRepository(CartItem)
    private readonly cartItems: Repository<CartItem>,
    @InjectRepository(StoreBranch)
    private readonly branches: Repository<StoreBranch>,
    @InjectRepository(WebsiteSettings)
    private readonly websiteSettings: Repository<WebsiteSettings>,
  ) {}

  private sanitize(error: unknown): never {
    if (error instanceof HttpException) throw error;
    throw new ServiceUnavailableException(
      'Cart storage is temporarily unavailable',
    );
  }

  /**
   * Check if cart feature is enabled for the store
   */
  private async checkCartEnabled(store: Store): Promise<void> {
    const limits = await effectiveLimits(this.stores.manager, store.ownerId);
    if (!store.enableCart || !limits.enableCart) {
      throw new BadRequestException('Cart feature is disabled for this store');
    }
  }

  /**
   * Check if WhatsApp checkout feature is enabled for the store
   */
  private async checkWhatsAppCheckoutEnabled(store: Store): Promise<void> {
    const limits = await effectiveLimits(this.stores.manager, store.ownerId);
    if (!store.enableWhatsAppCheckout || !limits.enableWhatsAppCheckout) {
      throw new BadRequestException(
        'WhatsApp checkout is disabled for this store',
      );
    }
  }

  /**
   * Looks up the active cart for this identity without creating one. Reads
   * use this: answering "your cart is empty" must not write a row.
   */
  private async findCart(
    storeId: string,
    userId: string | undefined,
    visitorId: string | undefined,
  ): Promise<Cart | null> {
    if (!userId) {
      if (!visitorId) throw new ForbiddenException('Cart identity required');
      return this.carts.findOne({
        where: {
          visitorId,
          userId: IsNull(),
          storeId,
          status: CartStatus.ACTIVE,
        },
      });
    }
    // Authenticated and anonymous carts are separate; never infer a merge.
    return this.carts.findOne({
      where: { userId, storeId, status: CartStatus.ACTIVE },
    });
  }

  private newCart(
    storeId: string,
    userId: string | undefined,
    visitorId: string | undefined,
    currency: string,
  ): Cart {
    return this.carts.create({
      userId: userId ?? null,
      visitorId: visitorId ?? null,
      storeId,
      // The first line sold decides the order currency. A shop may list items
      // in more than one currency, but one WhatsApp order is totalled in one.
      currency,
      status: CartStatus.ACTIVE,
      // Cart expires after 7 days of inactivity
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });
  }

  /**
   * Get or create a cart for a store. Only real mutations call this; the
   * anonymous HttpOnly cookie is issued by the guard, so its presence alone
   * must not persist an empty cart. `currency` is the currency of the item
   * being added: an empty cart has committed to no price yet, so the first
   * line decides it.
   */
  async getOrCreateCart(
    storeId: string,
    userId: string | undefined,
    visitorId: string | undefined,
    currency: string,
  ): Promise<Cart> {
    try {
      const cart = await this.findCart(storeId, userId, visitorId);
      // A new cart already carries its expiry; it must not be updated again
      // in the same request.
      if (!cart)
        return await this.carts.save(
          this.newCart(storeId, userId, visitorId, currency),
        );
      if (cart.expiresAt && cart.expiresAt < new Date()) {
        // Cart expired, retire it and start a fresh active row.
        await this.carts.update(cart.id, { status: CartStatus.EXPIRED });
        return await this.carts.save(
          this.newCart(storeId, userId, visitorId, currency),
        );
      }
      // Removing every line leaves a row with no committed price, so the next
      // first line may still set the currency. A cart that holds lines keeps
      // the currency its subtotal is already expressed in.
      if (cart.currency !== currency) {
        const lines = await this.cartItems.count({
          where: { cartId: cart.id },
        });
        if (lines === 0) {
          await this.carts.update(cart.id, { currency });
          cart.currency = currency;
        }
      }
      // Extend expiry on access: a cart lives seven days after its last use.
      await this.carts.update(cart.id, {
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
      return cart;
    } catch (error) {
      this.sanitize(error);
    }
  }

  async getCart(
    storeSlug: string,
    userId: string | undefined,
    visitorId: string | undefined,
  ): Promise<CartResponseDto> {
    try {
      const store = await this.stores.findOneBy({
        slug: storeSlug,
        ...publicWhere('store'),
      });
      if (!store) {
        throw new NotFoundException('Store not found');
      }

      await this.checkCartEnabled(store);

      // Get store's WhatsApp number from social media links
      const storeWhatsApp = store.socialMediaLinks?.whatsapp ?? null;
      const offer = shopOffer(store.designSettings);
      const cart = await this.findCart(store.id, userId, visitorId);
      // Browsing a cart-enabled shop used to persist an empty cart and
      // refresh its expiry for every visitor. Answer the compatible empty
      // shape instead and let the first real mutation create the row. A cart
      // past its expiry is answered the same way, without a write.
      if (!cart || (cart.expiresAt && cart.expiresAt < new Date()))
        return emptyCartResponseDto(store, store.slug, storeWhatsApp);
      // Reading a live cart still extends it: seven days after the last use.
      await this.carts.update(cart.id, {
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      });
      const items = await this.cartItems.find({
        where: { cartId: cart.id },
        order: { createdAt: 'ASC' },
      });

      return toCartResponseDto(
        cart,
        store.slug,
        store.name,
        storeWhatsApp,
        items,
        offer,
        await this.offerCategories(items, offer),
      );
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.sanitize(error);
    }
  }

  async addItem(
    storeSlug: string,
    dto: AddToCartDto,
    userId: string | undefined,
    visitorId: string | undefined,
  ): Promise<CartResponseDto> {
    try {
      const store = await this.stores.findOneBy({
        slug: storeSlug,
        ...publicWhere('store'),
      });
      if (!store) {
        throw new NotFoundException('Store not found');
      }

      await this.checkCartEnabled(store);

      const product = await this.products.findOneBy({
        id: dto.productId,
        ...publicWhere('product'),
      });
      if (!product) {
        throw new NotFoundException('Product not found');
      }
      if (product.storeId !== store.id) {
        throw new ForbiddenException('Product does not belong to this store');
      }
      if (product.status !== ProductStatus.ACTIVE) {
        throw new BadRequestException('Product is not available');
      }

      // Single-choice groups are required; multiple-choice groups are optional
      // add-ons, so sending none is a complete order. The canonical selection is
      // snapshotted on the cart line so a later option edit does not rewrite an
      // order that is already in progress.
      const selectedOptions = normalizeSelectedOptions(
        product.options,
        dto.selectedOptions,
      );
      const optionKey = selectedOptionsKey(selectedOptions);
      // A single-choice value with its own price replaces the base price; a
      // multiple-choice value adds its price on top. The request never supplies
      // prices; they always come from the product.
      const unitPriceCents = resolveOptionUnitPriceCents(
        product.priceCents,
        selectedOptions,
        readProductOptions(product.options),
      );

      const cart = await this.getOrCreateCart(
        store.id,
        userId,
        visitorId,
        product.currency,
      );

      // A cart adds up in exactly one currency, so a line can never be written
      // in another one. The storefront refuses this before the request, but the
      // API must also protect the subtotal from a direct call.
      if (cart.currency !== product.currency) {
        throw new BadRequestException(
          'This cart already holds items in a different currency. Clear the cart before adding this item.',
        );
      }

      const matchingItems = await this.cartItems.find({
        where: { cartId: cart.id, productId: dto.productId },
      });
      const existingQuantity = matchingItems.reduce(
        (sum, item) => sum + item.quantity,
        0,
      );
      // Stock applies to the product as a whole, across every option
      // combination, not just the line that is being changed.
      if (
        product.stockQuantity !== null &&
        product.stockQuantity < existingQuantity + dto.quantity
      ) {
        throw new ConflictException(
          `Only ${product.stockQuantity} items available in stock`,
        );
      }

      let cartItem = matchingItems.find(
        (item) => selectedOptionsKey(item.selectedOptions) === optionKey,
      );
      if (cartItem) {
        cartItem.quantity += dto.quantity;
        if (dto.notes !== undefined) cartItem.notes = dto.notes;
      } else {
        // Create a separate line for each option combination so the shop can
        // see which size or color belongs to each ordered item.
        cartItem = this.cartItems.create({
          cartId: cart.id,
          productId: product.id,
          quantity: dto.quantity,
          unitPriceCents,
          productName: product.name,
          productSlug: product.slug,
          notes: dto.notes ?? null,
          selectedOptions,
        });
      }

      await this.cartItems.save(cartItem);

      // Return updated cart
      return this.getCart(storeSlug, userId, visitorId);
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.sanitize(error);
    }
  }

  async updateItem(
    storeSlug: string,
    itemId: string,
    dto: UpdateCartItemDto,
    userId: string | undefined,
    visitorId: string | undefined,
  ): Promise<CartResponseDto> {
    try {
      const store = await this.stores.findOneBy({
        slug: storeSlug,
        ...publicWhere('store'),
      });
      if (!store) {
        throw new NotFoundException('Store not found');
      }

      await this.checkCartEnabled(store);

      const cart = await this.findCart(store.id, userId, visitorId);

      const cartItem = cart
        ? await this.cartItems.findOneBy({ id: itemId })
        : null;
      if (!cart || !cartItem) {
        throw new NotFoundException('Cart item not found');
      }
      if (cartItem.cartId !== cart.id) {
        throw new ForbiddenException('Cart item does not belong to this cart');
      }

      const product = await this.products.findOneBy({
        id: cartItem.productId,
        ...publicWhere('product'),
        storeId: store.id,
        status: ProductStatus.ACTIVE,
      });
      if (!product) {
        throw new NotFoundException('Product not found');
      }

      if (dto.quantity !== undefined) {
        if (product.stockQuantity !== null) {
          const siblingItems = await this.cartItems.find({
            where: { cartId: cart.id, productId: cartItem.productId },
          });
          const otherQuantity = siblingItems
            .filter((item) => item.id !== cartItem.id)
            .reduce((sum, item) => sum + item.quantity, 0);
          if (product.stockQuantity < otherQuantity + dto.quantity) {
            throw new ConflictException(
              `Only ${product.stockQuantity} items available in stock`,
            );
          }
        }
        cartItem.quantity = dto.quantity;
      }
      if (dto.notes !== undefined) cartItem.notes = dto.notes;

      await this.cartItems.save(cartItem);

      return this.getCart(storeSlug, userId, visitorId);
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException
      ) {
        throw error;
      }
      this.sanitize(error);
    }
  }

  async removeItem(
    storeSlug: string,
    itemId: string,
    userId: string | undefined,
    visitorId: string | undefined,
  ): Promise<CartResponseDto> {
    try {
      const store = await this.stores.findOneBy({
        slug: storeSlug,
        ...publicWhere('store'),
      });
      if (!store) {
        throw new NotFoundException('Store not found');
      }

      await this.checkCartEnabled(store);

      const cart = await this.findCart(store.id, userId, visitorId);

      const cartItem = cart
        ? await this.cartItems.findOneBy({ id: itemId })
        : null;
      if (!cart || !cartItem) {
        throw new NotFoundException('Cart item not found');
      }
      if (cartItem.cartId !== cart.id) {
        throw new ForbiddenException('Cart item does not belong to this cart');
      }

      await this.cartItems.remove(cartItem);

      return this.getCart(storeSlug, userId, visitorId);
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException
      ) {
        throw error;
      }
      this.sanitize(error);
    }
  }

  async clearCart(
    storeSlug: string,
    userId: string | undefined,
    visitorId: string | undefined,
  ): Promise<CartResponseDto> {
    try {
      const store = await this.stores.findOneBy({
        slug: storeSlug,
        ...publicWhere('store'),
      });
      if (!store) {
        throw new NotFoundException('Store not found');
      }

      await this.checkCartEnabled(store);

      const cart = await this.findCart(store.id, userId, visitorId);
      // Clearing a cart that was never created is a no-op, not a write.
      if (!cart)
        return emptyCartResponseDto(
          store,
          store.slug,
          store.socialMediaLinks?.whatsapp ?? null,
        );

      await this.cartItems.delete({ cartId: cart.id });

      return this.getCart(storeSlug, userId, visitorId);
    } catch (error) {
      if (error instanceof NotFoundException) {
        throw error;
      }
      this.sanitize(error);
    }
  }

  async checkout(
    storeSlug: string,
    dto: CheckoutDto,
    userId: string | undefined,
    visitorId: string | undefined,
  ): Promise<CheckoutResponseDto> {
    try {
      const store = await this.stores.findOneBy({
        slug: storeSlug,
        ...publicWhere('store'),
      });
      if (!store) {
        throw new NotFoundException('Store not found');
      }

      await this.checkCartEnabled(store);
      await this.checkWhatsAppCheckoutEnabled(store);

      const cart = await this.findCart(store.id, userId, visitorId);
      const items = cart
        ? await this.cartItems.find({ where: { cartId: cart.id } })
        : [];

      if (!cart || items.length === 0) {
        throw new BadRequestException('Cart is empty');
      }

      // Verify all products are still available and in stock. Option
      // combinations are separate cart lines, so quantities are summed per
      // product before comparing against the shared stock count.
      const quantitiesByProduct = new Map<string, number>();
      for (const item of items) {
        quantitiesByProduct.set(
          item.productId,
          (quantitiesByProduct.get(item.productId) ?? 0) + item.quantity,
        );
      }
      // One read for every distinct product, then validate each line: option
      // combinations are already separate lines of the same product.
      const visibleProducts = await this.products.find({
        where: {
          id: In([...quantitiesByProduct.keys()]),
          ...publicWhere('product'),
        },
      });
      const productsById = new Map(
        visibleProducts.map((product) => [product.id, product]),
      );
      for (const item of items) {
        const product = productsById.get(item.productId);
        if (!product || product.storeId !== store.id) {
          throw new BadRequestException(
            `Product "${item.productName}" is no longer available`,
          );
        }
        if (product.status !== ProductStatus.ACTIVE) {
          throw new BadRequestException(
            `Product "${item.productName}" is not available`,
          );
        }
        if (
          product.stockQuantity !== null &&
          product.stockQuantity <
            (quantitiesByProduct.get(product.id) ?? item.quantity)
        ) {
          throw new ConflictException(
            `Only ${product.stockQuantity} of "${item.productName}" available`,
          );
        }
      }

      const storeWhatsApp = store.socialMediaLinks?.whatsapp;

      // A branch-specific number takes priority so each location receives its
      // own orders. Without branches the shop-level WhatsApp remains the owner.
      let branch: StoreBranch | null = null;
      if (dto.branchId) {
        branch = await this.branches.findOneBy({
          id: dto.branchId,
          storeId: store.id,
        });
        if (!branch)
          throw new BadRequestException('The selected branch is unavailable');
      } else {
        branch = await this.branches.findOne({
          where: { storeId: store.id },
          order: { isPrimary: 'DESC', sortOrder: 'ASC' },
        });
      }

      const orderWhatsApp = branch?.whatsapp || storeWhatsApp;
      if (!orderWhatsApp) {
        throw new BadRequestException(
          'Store does not have a WhatsApp number configured for orders',
        );
      }
      const whatsappNumber = this.normalizePhoneNumber(orderWhatsApp);
      if (!/^\d{7,15}$/u.test(whatsappNumber)) {
        throw new BadRequestException(
          'Store WhatsApp number is not valid for orders',
        );
      }

      // Calculate totals. The sale is applied to each eligible line before the
      // lines are added up, exactly as the cart response does, so the shopper's
      // cart and the owner's WhatsApp message always agree. A category-scoped
      // sale uses the product's current category, never a stale cart guess.
      const offer = shopOffer(store.designSettings);
      const productOfferPercents = new Map<string, number>();
      for (const product of visibleProducts) {
        productOfferPercents.set(
          product.id,
          shopOfferForCategory(offer, product.categoryId),
        );
      }
      let baseSubtotal = BigInt(0);
      let subtotal = BigInt(0);
      for (const item of items) {
        baseSubtotal += BigInt(item.unitPriceCents) * BigInt(item.quantity);
        subtotal +=
          BigInt(
            applyShopOfferCents(
              item.unitPriceCents,
              productOfferPercents.get(item.productId) ?? 0,
            ),
          ) * BigInt(item.quantity);
      }
      const discountCents = (baseSubtotal - subtotal).toString();
      const offerPercent = offer?.percent ?? 0;

      const totalCents = subtotal.toString();
      const currency = cart.currency;
      const formattedTotal = formatCurrency(totalCents, currency);
      // The platform rate is pounds per dollar. With the shop's converted
      // price line on, an LBP cart also prints its dollar total and a USD cart
      // prints its pound total.
      const conversionRate = await this.lbpExchangeRate(store);
      const secondaryTotal =
        conversionRate > 0
          ? formatSecondaryCurrency(totalCents, currency, conversionRate)
          : null;

      // Build WhatsApp message
      const message = this.buildWhatsAppMessage(
        store.name,
        items,
        formattedTotal,
        secondaryTotal,
        conversionRate,
        currency,
        dto.customerNotes ?? '',
        dto.customerName ?? '',
        dto.customerPhone ?? '',
        branch,
        offerPercent,
        discountCents,
        productOfferPercents,
      );

      // Generate WhatsApp URL
      const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

      // Mark cart as checked out
      await this.carts.update(cart.id, {
        status: CartStatus.CHECKED_OUT,
        customerNotes: dto.customerNotes ?? null,
      });

      return {
        whatsappUrl,
        message,
        totalCents,
        currency,
        offerPercent,
        discountCents,
        secondaryTotal,
        branchId: branch?.id ?? null,
        branchName: branch?.name ?? null,
      };
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ForbiddenException ||
        error instanceof ConflictException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.sanitize(error);
    }
  }

  /**
   * Current product categories for a cart read. Only a category-scoped sale
   * needs them, so a shop-wide sale or a disabled sale does no extra query.
   */
  private async offerCategories(
    items: CartItem[],
    offer: ShopOfferSettings | null,
  ): Promise<Map<string, string | null>> {
    if (offer?.scope !== 'categories' || !items.length) return new Map();
    const ids = [...new Set(items.map((item) => item.productId))];
    const products = await this.products.find({
      where: { id: In(ids) },
      select: { id: true, categoryId: true },
    });
    return new Map(products.map((product) => [product.id, product.categoryId]));
  }

  /**
   * The platform's pounds-per-dollar rate for shops that show the other
   * currency. It converts in both directions at checkout, so an unreadable
   * rate never blocks an order: the message simply keeps the cart's own
   * currency, exactly as before the converted line existed.
   */
  private async lbpExchangeRate(store: Store): Promise<number> {
    if (!store.showPricesInLbp) return 0;
    try {
      const settings = await this.websiteSettings.findOneBy({ id: 1 });
      const rate = settings?.lbpExchangeRate ?? 0;
      return Number.isInteger(rate) && rate > 0 ? rate : 0;
    } catch {
      return 0;
    }
  }

  private normalizePhoneNumber(phone: string): string {
    // A saved shop link may carry a prefilled message; never let digits from
    // the query string become part of the destination number.
    try {
      const url = new URL(phone);
      if (url.protocol === 'https:' && url.hostname === 'wa.me')
        return url.pathname.replace(/\D/gu, '');
    } catch {
      /* Not a URL: treat the value as a phone number. */
    }
    // wa.me expects digits only, without spaces, dashes, or a leading plus.
    return phone.replace(/\D/gu, '');
  }

  private buildWhatsAppMessage(
    storeName: string,
    items: CartItem[],
    total: string,
    secondaryTotal: string | null,
    conversionRate: number,
    currency: string,
    customerNotes: string,
    customerName: string,
    customerPhone: string,
    branch: StoreBranch | null,
    offerPercent: number,
    discountCents: string,
    productOfferPercents: ReadonlyMap<string, number> = new Map(),
  ): string {
    const lines: string[] = [];
    lines.push(`*New Order from ${storeName}*`);
    lines.push('');

    if (branch) {
      lines.push(`*Branch:* ${branch.name}`);
      const address = [branch.address, branch.city, branch.country]
        .filter((value) => value?.trim())
        .join(', ');
      if (address) lines.push(`*Location:* ${address}`);
      lines.push('');
    }

    if (customerName) {
      lines.push(`*Customer:* ${customerName}`);
    }
    if (customerPhone) {
      lines.push(`*Phone:* ${customerPhone}`);
    }
    lines.push('');

    lines.push('*Items:*');
    for (const item of items) {
      const linePercent = productOfferPercents.get(item.productId) ?? 0;
      const lineTotal =
        BigInt(applyShopOfferCents(item.unitPriceCents, linePercent)) *
        BigInt(item.quantity);
      const formattedLineTotal = formatCurrency(lineTotal.toString(), currency);
      const secondaryLine =
        conversionRate > 0
          ? formatSecondaryCurrency(
              lineTotal.toString(),
              currency,
              conversionRate,
            )
          : null;
      const formattedLineSecondary = secondaryLine ? ` (${secondaryLine})` : '';
      lines.push(
        `• ${item.productName} x${item.quantity} = ${formattedLineTotal}${formattedLineSecondary}`,
      );
      if (item.selectedOptions?.length) {
        // A multiple-choice group contributes several values with one name;
        // list them once so the owner reads "Extras: bread, meat".
        const grouped = new Map<string, string[]>();
        for (const option of item.selectedOptions) {
          const price =
            option.priceCents && option.priceCents !== '0'
              ? ` (${option.multiple ? '+' : ''}${formatCurrency(
                  applyShopOfferCents(option.priceCents, linePercent),
                  currency,
                )})`
              : '';
          const values = grouped.get(option.name) ?? [];
          values.push(`${option.value}${price}`);
          grouped.set(option.name, values);
        }
        const optionLine = [...grouped.entries()]
          .map(([name, values]) => `${name}: ${values.join(', ')}`)
          .join(' · ');
        lines.push(`  ${optionLine}`);
      }
      if (item.notes) {
        lines.push(`  Note: ${item.notes}`);
      }
    }
    lines.push('');
    if (offerPercent > 0 && discountCents !== '0') {
      lines.push(
        `*Shop sale (${offerPercent}%):* -${formatCurrency(discountCents, currency)}`,
      );
    }
    lines.push(
      `*Total:* ${total}${secondaryTotal ? ` (${secondaryTotal})` : ''}`,
    );
    lines.push('');

    if (customerNotes) {
      lines.push(`*Customer Notes:* ${customerNotes}`);
      lines.push('');
    }

    lines.push(`Order placed via ${storeName} showcase`);
    return lines.join('\n');
  }
}

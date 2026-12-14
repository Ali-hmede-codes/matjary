import './OfferBanner.css';
import type { CSSProperties } from 'react';
import { ShoppingBag, Utensils } from 'lucide-react';
import {
  offerCoversCategory,
  offerHeadline,
  offerNote,
  offerScopeLabel,
  offerValidUntil,
  shopOffer,
  type StoreDesign,
} from '../lib/design.ts';
import { ShopImage } from './catalog';
import { SealCoupon } from './offer-designs/SealCoupon';
import { ShoppingCoupon } from './offer-designs/ShoppingCoupon';

/**
 * The shop sale coupon.
 *
 * The default `ticket` layout follows the owner's reference ticket: a cream
 * paper body with the shop name, a big "Discount coupon" title, the scope and
 * validity line, plus a coloured stub on the right carrying the percentage.
 * The shop logo (or its monogram) sits between the copy and the stub. The
 * `shopping` and `seal` designs are painted by their own components under
 * offer-designs/. Everything inherits the storefront's palette, type, radius
 * and derived sticker colors instead of using one fixed graphic.
 *
 * When the sale is scoped to categories, a product/category page passes its
 * own category id and the coupon disappears when that page is not in the sale.
 */
export function OfferBanner({
  design,
  restaurant,
  cartEnabled,
  shopName,
  shopSlug,
  logoKey,
  categoryId,
  style,
}: {
  design: StoreDesign | null | undefined;
  restaurant: boolean;
  cartEnabled: boolean;
  shopName: string;
  shopSlug: string;
  logoKey?: string | null;
  /** Undefined on the shop page; null when the page has no category. */
  categoryId?: string | null;
  /** Studio previews supply the shop theme tokens; a real shop inherits them. */
  style?: CSSProperties;
}) {
  const offer = shopOffer(design);
  if (!offer) return null;
  if (
    offer.scope === 'categories' &&
    categoryId !== undefined &&
    !offerCoversCategory(offer, categoryId)
  )
    return null;

  const shared = { offer, restaurant, cartEnabled, shopName, style };
  if (design?.offerDesign === 'shopping') return <ShoppingCoupon {...shared} />;
  if (design?.offerDesign === 'seal') return <SealCoupon {...shared} />;

  const validUntil = offerValidUntil(offer);
  const BrandIcon = restaurant ? Utensils : ShoppingBag;

  return (
    <aside
      className="shop-offer shop-coupon"
      aria-label={`Shop sale: ${offer.percent}% off`}
      style={style}
    >
      <div className="shop-coupon-main">
        <p className="shop-coupon-brand">
          <span className="shop-coupon-brand-mark" aria-hidden="true">
            <BrandIcon size={13} />
          </span>
          <span className="shop-coupon-brand-name notranslate" dir="auto">
            {shopName}
          </span>
        </p>
        <div className="shop-coupon-content">
          <div className="shop-coupon-copy">
            <p className="shop-coupon-title" dir="auto">
              {offerHeadline(offer)}
            </p>
            <p className="shop-coupon-meta">
              <span>{offerScopeLabel(offer)}</span>
              <span aria-hidden="true">·</span>
              <span>
                {validUntil ? `Valid until ${validUntil}` : 'Limited time'}
              </span>
            </p>
            <p className="shop-coupon-note" dir="auto">
              {offerNote(offer, cartEnabled)}
            </p>
          </div>
          <span className="shop-coupon-art" aria-hidden="true">
            <ShopImage value={logoKey} alt="" fallbackName={shopName} />
          </span>
        </div>
      </div>
      <div className="shop-coupon-stub">
        <span className="shop-coupon-voucher">Voucher</span>
        <span className="shop-coupon-value">
          <strong>{offer.percent}</strong>
          <b>%</b>
        </span>
        <span className="shop-coupon-discount">Discount</span>
        <span className="shop-coupon-handle notranslate" dir="ltr">
          @{shopSlug}
        </span>
      </div>
    </aside>
  );
}

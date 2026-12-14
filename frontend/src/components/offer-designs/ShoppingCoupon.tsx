import {
  offerDesignTitle,
  offerNote,
  offerValidUntil,
} from '../../lib/design.ts';
import type { OfferDesignProps } from './types';
import './ShoppingCoupon.css';

/**
 * The first reference coupon: a white, vertically-set savings stub on the left
 * and a bold colored body with the shop name, oversized headline and validity
 * line. Both outer edges and the stub perforation are cut into the ticket.
 */
export function ShoppingCoupon({
  offer,
  restaurant,
  cartEnabled,
  shopName,
  style,
}: OfferDesignProps) {
  const validUntil = offerValidUntil(offer);
  return (
    <aside
      className="shop-offer shopping-coupon"
      aria-label={`Shop sale: ${offer.percent}% off`}
      style={style}
    >
      <div className="shopping-coupon-ticket">
        <div className="shopping-coupon-stub" aria-hidden="true">
          <span className="shopping-coupon-stub-label">Shopping coupon</span>
          <span className="shopping-coupon-percent">{offer.percent}%</span>
        </div>
        <div className="shopping-coupon-body">
          <p className="shopping-coupon-brand notranslate" dir="auto">
            {shopName}
          </p>
          <p className="shopping-coupon-title" dir="auto">
            {offerDesignTitle(offer, 'shopping', restaurant)}
          </p>
          <p className="shopping-coupon-validity">
            {validUntil ? (
              <>
                <span>Valid until</span>
                <strong>{validUntil}</strong>
              </>
            ) : (
              <strong>Limited time</strong>
            )}
          </p>
          <p className="sr-only">{offerNote(offer, cartEnabled)}</p>
        </div>
      </div>
    </aside>
  );
}

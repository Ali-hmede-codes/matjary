import { ShoppingBag, Utensils } from 'lucide-react';
import {
  offerDesignTitle,
  offerNote,
  offerValidUntil,
} from '../../lib/design.ts';
import type { OfferDesignProps } from './types';
import './SealCoupon.css';

// A 12-lobed coupon seal. The wavy silhouette is the signature of the second
// reference; keeping the path in the component makes it recyclable at any size.
const sealPath =
  'M80 22 Q100.71 2.73 109 29.77 Q136.57 23.43 130.23 51 Q157.27 59.29 138 80 Q157.27 100.71 130.23 109 Q136.57 136.57 109 130.23 Q100.71 157.27 80 138 Q59.29 157.27 51 130.23 Q23.43 136.57 29.77 109 Q2.73 100.71 22 80 Q2.73 59.29 29.77 51 Q23.43 23.43 51 29.77 Q59.29 2.73 80 22 Z';

/**
 * The second reference coupon: a rounded ticket with a wavy discount seal, a
 * headline block, a dashed perforation and a decorative barcode. The artwork
 * stays a coupon for a shop or restaurant; the copy follows the shop's sale.
 */
export function SealCoupon({
  offer,
  restaurant,
  cartEnabled,
  style,
}: OfferDesignProps) {
  const validUntil = offerValidUntil(offer);
  const BrandIcon = restaurant ? Utensils : ShoppingBag;
  return (
    <aside
      className="shop-offer seal-coupon"
      aria-label={`Shop sale: ${offer.percent}% off`}
      style={style}
    >
      <div className="seal-coupon-ticket">
        <div className="seal-coupon-badge" aria-hidden="true">
          <svg
            className="seal-coupon-seal"
            viewBox="0 0 160 160"
            aria-hidden="true"
            focusable="false"
          >
            <path d={sealPath} fill="var(--combo-paper, #ffffff)" />
          </svg>
          <span className="seal-coupon-badge-content">
            <span className="seal-coupon-brand-icon">
              <BrandIcon size={24} aria-hidden="true" />
            </span>
            <span className="seal-coupon-offer">
              <strong>{offer.percent}%</strong>
              <span>OFF</span>
            </span>
          </span>
        </div>
        <div className="seal-coupon-copy">
          <p className="seal-coupon-kicker">Coupon</p>
          <p className="seal-coupon-title" dir="auto">
            {offerDesignTitle(offer, 'seal', restaurant)}
          </p>
          <p className="seal-coupon-validity">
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
        <span className="seal-coupon-perforation" aria-hidden="true" />
        <span className="seal-coupon-barcode" aria-hidden="true" />
      </div>
    </aside>
  );
}

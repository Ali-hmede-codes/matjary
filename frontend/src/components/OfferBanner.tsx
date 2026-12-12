import './OfferBanner.css';
import { BadgePercent, Sparkles } from 'lucide-react';
import type { CSSProperties } from 'react';
import {
  offerHeadline,
  offerNote,
  shopOffer,
  type StoreDesign,
} from '../lib/design.ts';

/**
 * The shop-wide offer ticket.
 *
 * It paints from the same design tokens as the rest of the storefront, so the
 * palette, display type, corner shape and spacing all follow the owner's shop
 * design instead of a fixed campaign graphic. The cart applies the percentage
 * when the shop has one; a shop without a cart states that shoppers should
 * mention the offer instead.
 */
export function OfferBanner({
  design,
  restaurant,
  cartEnabled,
  style,
}: {
  design: StoreDesign | null | undefined;
  restaurant: boolean;
  cartEnabled: boolean;
  /** Studio previews supply the shop theme tokens; a real shop inherits them. */
  style?: CSSProperties;
}) {
  const offer = shopOffer(design);
  if (!offer) return null;
  return (
    <aside
      className="shop-offer"
      aria-label={`Shop offer: ${offer.percent}% off`}
      style={style}
    >
      <span className="shop-offer-glow" aria-hidden="true" />
      <span className="shop-offer-badge" aria-hidden="true">
        <span className="shop-offer-badge-value">
          <strong>{offer.percent}</strong>
          <b>%</b>
        </span>
        <small>off</small>
      </span>
      <div className="shop-offer-copy">
        <p className="shop-offer-eyebrow">
          <Sparkles size={13} aria-hidden="true" /> Shop offer
        </p>
        <p className="shop-offer-title" dir="auto">
          {offerHeadline(offer, restaurant)}
        </p>
        <p className="shop-offer-note" dir="auto">
          {offerNote(offer, cartEnabled)}
        </p>
      </div>
      <span className="shop-offer-tag" aria-hidden="true">
        <BadgePercent size={15} /> Shop-wide
      </span>
    </aside>
  );
}

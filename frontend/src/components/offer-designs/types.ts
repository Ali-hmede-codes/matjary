import type { CSSProperties } from 'react';
import type { ShopOffer } from '../../lib/design.ts';

/** Everything a coupon artwork needs once OfferBanner has resolved the sale. */
export interface OfferDesignProps {
  offer: ShopOffer;
  restaurant: boolean;
  cartEnabled: boolean;
  shopName: string;
  /** Studio previews supply the shop theme tokens; a real shop inherits them. */
  style?: CSSProperties;
}

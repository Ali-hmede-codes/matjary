import { useId } from 'react';
import {
  comboLabelAt,
  offerCoversCategory,
  offerIsCategoryScoped,
  type ShopOffer,
} from '../lib/design.ts';
import {
  categorySlug,
  storeCategoryPath,
  type MenuCategoryGroup,
} from '../lib/storefront';
import { enableMouseScrolling } from '../lib/website';
import { ComboOfferLabel } from './combo-labels';
import './SaleCategoryRail.css';

/**
 * A shop-level shortcut to every category in the live sale.
 *
 * The catalogue lives inside the Shop tab, while many shops open on Posts.
 * Without this row a shopper can miss the sale labels entirely until they
 * switch tabs, so the discounted categories (and their labels) stay one tap
 * away above the tabs. Only a categories-scoped sale gets this row: an
 * all-shop sale already covers everything, so listing the whole catalogue as
 * "Categories in the sale" would be redundant and misleading.
 */
export function SaleCategoryRail({
  groups,
  offer,
  shopSlug,
}: {
  groups: MenuCategoryGroup[];
  offer: ShopOffer | null;
  shopSlug: string;
}) {
  const headingId = useId();
  if (!offerIsCategoryScoped(offer)) return null;
  const saleGroups = groups
    .map((group, index) => ({ group, index }))
    .filter(({ group }) => offerCoversCategory(offer, group.key));
  if (saleGroups.length === 0) return null;
  return (
    <section className="shop-sale-categories" aria-labelledby={headingId}>
      <div className="shop-sale-categories-head">
        <div>
          <p className="shop-sale-categories-eyebrow">Shop sale</p>
          <h2 id={headingId}>Categories in the sale</h2>
        </div>
        <span className="shop-sale-categories-percent">
          {offer.percent}% off
        </span>
      </div>
      <div
        ref={enableMouseScrolling}
        className="shop-sale-category-rail"
        role="group"
        aria-label="Categories in the sale"
        tabIndex={0}
      >
        {saleGroups.map(({ group, index }) => (
          <a
            key={group.key}
            className="shop-sale-category"
            href={storeCategoryPath(shopSlug, categorySlug(group.name))}
            aria-label={`${group.name} — ${group.count} ${group.count === 1 ? 'item' : 'items'}, ${offer.percent}% off`}
          >
            <ComboOfferLabel
              variant={comboLabelAt(index)}
              percent={offer.percent}
              className="shop-sale-category-label"
            />
            <span className="shop-sale-category-copy">
              <span className="shop-sale-category-name notranslate" dir="auto">
                {group.name}
              </span>
              <span className="shop-sale-category-count">
                {group.count} {group.count === 1 ? 'item' : 'items'}
              </span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

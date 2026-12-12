import { useState } from 'react';
import type { Product } from '../../../lib/api';
import { storeProductPath } from '../../../lib/storefront';
import type { CatalogGrid, CatalogGridProps, CatalogItemProps } from '../types';
import {
  AddToCart,
  PriceLabels,
  ProductDescription,
  ProductLink,
  ProductName,
  SaleBadge,
  ShopImage,
  isUnavailable,
  revealDelay,
  tileDelay,
} from '../primitives';

/**
 * The tracked-stock line of the chips row. It keeps the same low-stock
 * threshold as StockBadge, so two grids of the same shop never disagree about
 * what "almost gone" means. A sold-out item gets a chip because the card has no
 * free corner for the usual pill.
 */
function stockChip(product: Product): string | null {
  if (isUnavailable(product)) return 'Sold out';
  const left = product.stockQuantity;
  if (left === null || left <= 0 || left > 5) return null;
  return `${left} left`;
}

/** The owner's own labels, deduped and capped so they never crowd the price. */
function ownerTags(product: Product): string[] {
  return Array.from(
    new Set((product.tags ?? []).map((tag) => tag.trim()).filter(Boolean)),
  ).slice(0, 2);
}

function PosterCard({
  product,
  cart,
  href,
  lbpRate,
  showDescriptions,
  delay,
}: CatalogItemProps) {
  const images = product.imageKeys ?? [];
  const [photo, setPhoto] = useState(0);
  // A saved index can outlive a shorter photo list; the cover is the fallback.
  const shown = images[photo] ?? images[0];
  const tags = ownerTags(product);
  const stock = stockChip(product);
  const unavailable = isUnavailable(product);
  return (
    <article
      className={`shop-poster-card${unavailable ? ' is-unavailable' : ''}`}
      style={tileDelay(delay)}
    >
      <ProductLink
        product={product}
        href={href}
        className="shop-poster-art"
        ariaLabel={`Open ${product.name}`}
      >
        <ShopImage value={shown} alt={product.name} />
      </ProductLink>
      <span className="shop-poster-scrim" aria-hidden="true" />
      <SaleBadge product={product} />
      <div className="shop-poster-body">
        {/* A second photo earns the dots from the reference: the card becomes a
            small gallery instead of a poster of one picture. */}
        {images.length > 1 && (
          <div
            className="shop-poster-dots"
            role="group"
            aria-label={`${product.name} photos`}
          >
            {images.map((_, index) => (
              <button
                key={index}
                type="button"
                className={`shop-poster-dot${index === photo ? ' is-active' : ''}`}
                aria-label={`Show photo ${index + 1} of ${images.length}`}
                aria-pressed={index === photo}
                onClick={() => setPhoto(index)}
              />
            ))}
          </div>
        )}
        <div className="shop-poster-head">
          <ProductName product={product} href={href} />
          <PriceLabels
            product={product}
            lbpRate={lbpRate}
            className="shop-poster-price"
          />
        </div>
        <ProductDescription product={product} visible={showDescriptions} />
        {(tags.length > 0 || stock) && (
          <div className="shop-poster-chips">
            {tags.map((tag) => (
              <span className="shop-poster-chip" key={tag}>
                {tag}
              </span>
            ))}
            {stock && (
              <span className="shop-poster-chip is-stock">{stock}</span>
            )}
          </div>
        )}
        <div className="shop-poster-action">
          <AddToCart
            product={product}
            cart={cart}
            chooseHref={href}
            label="Add to cart"
            icon={null}
          />
        </div>
      </div>
    </article>
  );
}

function PosterGrid({
  products,
  cart,
  shopSlug,
  lbpRate,
  showDescriptions,
}: CatalogGridProps) {
  return (
    <div className="shop-catalog-items layout-poster">
      {products.map((product, index) => (
        <PosterCard
          key={product.id}
          product={product}
          cart={cart}
          href={storeProductPath(shopSlug, product.slug)}
          lbpRate={lbpRate}
          showDescriptions={showDescriptions}
          delay={revealDelay(index)}
        />
      ))}
    </div>
  );
}

/**
 * Poster card: one tall 3:4 photo per card, exactly like a printed poster — the
 * sale pill in the corner, the dots of a small gallery, then the name, price,
 * description and tags over a scrim, with the buy action as a full-width bar.
 */
export const posterGrid: CatalogGrid = {
  key: 'poster',
  wire: [
    [2, 2, 11, 15],
    [15, 2, 11, 15],
    [28, 2, 10, 14],
    [2, 19, 11, 15],
    [15, 19, 11, 15],
    [28, 19, 10, 14],
  ],
  skeleton: { shape: 'card', rows: 6, frame: 'layout-poster' },
  imageLed: true,
  Grid: PosterGrid,
};

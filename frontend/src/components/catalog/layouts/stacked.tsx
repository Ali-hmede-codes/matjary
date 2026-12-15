import { ArrowUpRight } from 'lucide-react';
import { storeProductPath } from '../../../lib/storefront';
import type { CatalogGrid, CatalogGridProps, CatalogItemProps } from '../types';
import {
  AddToCart,
  PriceLabels,
  ProductLink,
  ProductName,
  SaleBadge,
  ShopImage,
  StockBadge,
  isUnavailable,
  revealDelay,
  tileDelay,
} from '../primitives';

function GradientCard({
  product,
  cart,
  href,
  lbpRate,
  delay,
}: CatalogItemProps) {
  const unavailable = isUnavailable(product);
  const category = product.categoryName || product.category;
  return (
    <article
      className={`shop-tint-card${unavailable ? ' is-unavailable' : ''}`}
      style={tileDelay(delay)}
    >
      <div className="shop-tint-art">
        <ProductLink
          product={product}
          href={href}
          className="shop-tint-art-link"
          ariaLabel={`Open ${product.name}`}
        >
          <ShopImage value={product.imageKeys?.[0]} alt={product.name} />
          {/* The reference's colour wash: a silvery haze above a gradient
              that glows in the shop's own brand colour toward the bottom. */}
          <span className="shop-tint-wash" aria-hidden="true" />
          {/* A decorative open mark like the reference's glass corner control.
              It lives inside the photo link, so it adds no extra tab stop. */}
          <span className="shop-tint-open" aria-hidden="true">
            <ArrowUpRight size={18} />
          </span>
        </ProductLink>
        <SaleBadge product={product} />
        <StockBadge product={product} cart={cart} />
      </div>
      <div className="shop-tint-copy">
        <div className="shop-tint-head">
          <div className="shop-tint-text">
            <ProductName product={product} href={href} />
            <span className="shop-tint-meta">
              <span className="shop-tint-dot" aria-hidden="true" />
              <PriceLabels
                product={product}
                lbpRate={lbpRate}
                className="shop-tint-price"
              />
              {category && (
                <span className="shop-tint-category">
                  <span className="shop-tint-sep" aria-hidden="true">
                    ·
                  </span>
                  <span className="shop-tint-cattext notranslate">
                    {category}
                  </span>
                </span>
              )}
            </span>
          </div>
          <AddToCart
            product={product}
            cart={cart}
            chooseHref={href}
            label="Add"
            icon="cart"
          />
        </div>
      </div>
    </article>
  );
}

function GradientGrid({ products, cart, shopSlug, lbpRate }: CatalogGridProps) {
  return (
    <div className="shop-catalog-items layout-stacked">
      {products.map((product, index) => (
        <GradientCard
          key={product.id}
          product={product}
          cart={cart}
          href={storeProductPath(shopSlug, product.slug)}
          lbpRate={lbpRate}
          delay={revealDelay(index)}
        />
      ))}
    </div>
  );
}

/**
 * Glow design: a white rounded photo card with the shop colour glowing through
 * the image, then the product name, price/category line and a dark pill buy
 * button. The saved key stays `stacked` so shops that picked this layout keep
 * it after the stack layers were replaced by the contact-card composition.
 */
export const stackedGrid: CatalogGrid = {
  key: 'stacked',
  wire: [
    [2, 2, 9, 12],
    [12, 2, 9, 12],
    [22, 2, 9, 12],
    [32, 2, 6, 12],
    [2, 16, 9, 11],
    [12, 16, 9, 11],
    [22, 16, 9, 11],
    [32, 16, 6, 11],
  ],
  skeleton: { shape: 'card', rows: 6, frame: 'layout-stacked' },
  imageLed: true,
  Grid: GradientGrid,
};

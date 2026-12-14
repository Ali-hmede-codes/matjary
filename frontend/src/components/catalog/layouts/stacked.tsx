import { ArrowUpRight } from 'lucide-react';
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
  StockBadge,
  isUnavailable,
  revealDelay,
  tileDelay,
} from '../primitives';

function StackCard({
  product,
  cart,
  href,
  lbpRate,
  showDescriptions,
  delay,
  alternate,
}: CatalogItemProps & { alternate: boolean }) {
  const unavailable = isUnavailable(product);
  const category = product.categoryName || product.category;
  return (
    <article
      className={`shop-stack-card${alternate ? ' is-alternate' : ''}${
        unavailable ? ' is-unavailable' : ''
      }`}
      style={tileDelay(delay)}
    >
      <span className="shop-stack-layer is-far" aria-hidden="true" />
      <span className="shop-stack-layer is-near" aria-hidden="true" />
      <div className="shop-stack-front">
        <div className="shop-stack-art">
          <ProductLink
            product={product}
            href={href}
            className="shop-stack-art-link"
            ariaLabel={`Open ${product.name}`}
          >
            <ShopImage value={product.imageKeys?.[0]} alt={product.name} />
            {/* A decorative open mark, like the reference card's glass corner
                button. It sits inside the photo link, so it adds no extra tab
                stop and the whole window stays clickable. */}
            <span className="shop-stack-open" aria-hidden="true">
              <ArrowUpRight size={18} />
            </span>
          </ProductLink>
          <SaleBadge product={product} />
          <StockBadge product={product} cart={cart} />
        </div>
        <div className="shop-stack-copy">
          <ProductName product={product} href={href} />
          {category && (
            <span className="shop-stack-meta">
              <span className="shop-stack-dot" aria-hidden="true" />
              <span className="shop-stack-category notranslate">
                {category}
              </span>
            </span>
          )}
          <ProductDescription product={product} visible={showDescriptions} />
          <div className="shop-stack-bottom">
            <PriceLabels
              product={product}
              lbpRate={lbpRate}
              className="shop-stack-price"
            />
            <AddToCart product={product} cart={cart} chooseHref={href} />
          </div>
        </div>
      </div>
    </article>
  );
}

function StackedGrid({
  products,
  cart,
  shopSlug,
  lbpRate,
  showDescriptions,
}: CatalogGridProps) {
  return (
    <div className="shop-catalog-items layout-stacked">
      {products.map((product, index) => (
        <StackCard
          key={product.id}
          product={product}
          cart={cart}
          href={storeProductPath(shopSlug, product.slug)}
          lbpRate={lbpRate}
          showDescriptions={showDescriptions}
          delay={revealDelay(index)}
          alternate={index % 2 === 1}
        />
      ))}
    </div>
  );
}

/**
 * Stacked card: a white product card resting on two offset colour cards. The
 * front follows the contact-card composition: one large rounded photo with a
 * glass corner mark, then the name, category, description, price and a dark
 * pill buy button. The layers are decorative and never intercept a tap.
 */
export const stackedGrid: CatalogGrid = {
  key: 'stacked',
  wire: [
    [2, 4, 12, 14],
    [6, 7, 12, 14],
    [10, 10, 12, 14],
  ],
  skeleton: { shape: 'card', rows: 6, frame: 'layout-stacked' },
  imageLed: true,
  Grid: StackedGrid,
};

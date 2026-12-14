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
  StockBadge,
  isUnavailable,
  revealDelay,
  tileDelay,
} from '../primitives';

/** The owner's first label, shown as the card's corner sticker. */
function ownerTag(product: Product): string | null {
  return (
    product.tags?.map((tag) => tag.trim()).find((tag) => tag.length > 0) ?? null
  );
}

function PopCard({
  product,
  cart,
  href,
  lbpRate,
  showDescriptions,
  delay,
  tone,
}: CatalogItemProps & { tone: number }) {
  const unavailable = isUnavailable(product);
  const tag = ownerTag(product);
  const category = product.categoryName || product.category;
  return (
    <article
      className={`shop-pop-card is-tone-${tone}${
        unavailable ? ' is-unavailable' : ''
      }`}
      style={tileDelay(delay)}
    >
      <div className="shop-pop-art">
        <ProductLink
          product={product}
          href={href}
          className="shop-pop-art-link"
          ariaLabel={`Open ${product.name}`}
        >
          <ShopImage value={product.imageKeys?.[0]} alt={product.name} />
        </ProductLink>
        {tag && (
          <span className="shop-pop-tag" title={tag}>
            {tag}
          </span>
        )}
        <SaleBadge product={product} />
        <StockBadge product={product} cart={cart} />
      </div>
      <div className="shop-pop-copy">
        {category && (
          <span className="shop-pop-kicker notranslate">{category}</span>
        )}
        <ProductName product={product} href={href} />
        <ProductDescription product={product} visible={showDescriptions} />
        <div className="shop-pop-bottom">
          <PriceLabels
            product={product}
            lbpRate={lbpRate}
            className="shop-pop-price"
          />
          <AddToCart product={product} cart={cart} chooseHref={href} />
        </div>
      </div>
    </article>
  );
}

function PopGrid({
  products,
  cart,
  shopSlug,
  lbpRate,
  showDescriptions,
}: CatalogGridProps) {
  return (
    <div className="shop-catalog-items layout-pop">
      {products.map((product, index) => (
        <PopCard
          key={product.id}
          product={product}
          cart={cart}
          href={storeProductPath(shopSlug, product.slug)}
          lbpRate={lbpRate}
          showDescriptions={showDescriptions}
          delay={revealDelay(index)}
          tone={index % 4}
        />
      ))}
    </div>
  );
}

/**
 * Color pop: a bright card whose pale rounded window holds the photo, with a
 * sticker, a bold name and description, then the price beside a dark pill buy
 * button. Four card colours rotate so a row reads like a colourful shelf.
 */
export const popGrid: CatalogGrid = {
  key: 'pop',
  wire: [
    [2, 2, 9, 11],
    [12, 2, 9, 11],
    [22, 2, 9, 11],
    [32, 2, 6, 11],
    [2, 15, 9, 11],
    [12, 15, 9, 11],
    [22, 15, 9, 11],
    [32, 15, 6, 11],
  ],
  skeleton: { shape: 'card', rows: 6, frame: 'layout-pop' },
  imageLed: true,
  Grid: PopGrid,
};

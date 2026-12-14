import './storefront.css';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { LayoutGrid, Share2, ShoppingBag, Utensils } from 'lucide-react';
import {
  ApiError,
  assetUrl,
  getJson,
  type ProductList,
  type Store,
  type StoreCategoryList,
} from '../lib/api';
import {
  comboLabelAt,
  offerCoversCategory,
  resolveCategoryLayout,
  shopOffer,
} from '../lib/design.ts';
import {
  categorySlug,
  catalogLayout,
  categoryIndexGroups,
  sharePath,
  storeCategoryPath,
  storeMediaUrl,
  storeMenuPath,
  storePath,
  storePresentation,
  lbpRateFor,
} from '../lib/storefront';
import { useShopCart } from '../hooks/useShopCart';
import { brandingUrl, enableMouseScrolling } from '../lib/website';
import { usePageSeo } from '../hooks/usePageSeo';
import { useShare } from '../hooks/useShare';
import { useWebsiteSettings } from '../hooks/useWebsiteSettings';
import { CatalogItems, CatalogLoading } from './catalog';
import {
  StoreDetailLoading,
  StoreDetailMissing,
  StoreDetailShell,
} from './StoreDetail';
import { StatusBanner } from './Feedback';
import { ComboOfferLabel } from './combo-labels';

export function StoreCategoryPage({
  shopSlug,
  categorySlug: categoryParam,
}: {
  shopSlug: string;
  categorySlug: string;
}) {
  const { settings } = useWebsiteSettings(false, true);
  const storeQuery = useQuery({
    queryKey: ['storefront', shopSlug],
    queryFn: ({ signal }) =>
      getJson<Store>(`stores/${encodeURIComponent(shopSlug)}`, signal),
    retry: (count, error) =>
      !(error instanceof ApiError && error.status === 404) && count < 1,
  });
  const notFound =
    storeQuery.error instanceof ApiError && storeQuery.error.status === 404;
  const store = notFound ? undefined : storeQuery.data;
  const cart = useShopCart(store);
  const categoriesQuery = useQuery({
    queryKey: ['storefront-categories', shopSlug],
    queryFn: ({ signal }) =>
      getJson<StoreCategoryList>(
        `stores/${encodeURIComponent(shopSlug)}/categories`,
        signal,
      ),
    enabled: Boolean(store),
    // Category order and names are owner-editable; never render a tab row from
    // a cached list that predates the latest change.
    staleTime: 0,
    refetchOnMount: 'always',
  });
  const groups = categoryIndexGroups(
    categoriesQuery.data?.items ?? [],
    categoriesQuery.data?.uncategorized ?? 0,
  );
  const categoryPosition = groups.findIndex(
    (group) => categorySlug(group.name) === categoryParam,
  );
  const group = categoryPosition >= 0 ? groups[categoryPosition] : undefined;
  const productsQuery = useInfiniteQuery({
    queryKey: ['storefront-category-products', shopSlug, group?.key ?? ''],
    initialPageParam: 0,
    queryFn: ({ signal, pageParam }) => {
      const params = new URLSearchParams({
        limit: '24',
        offset: String(pageParam),
      });
      if (group) params.set('categoryId', group.key);
      return getJson<ProductList>(
        `stores/${encodeURIComponent(shopSlug)}/products?${params}`,
        signal,
      );
    },
    getNextPageParam: (page, _pages, offset) =>
      page.items.length && offset + page.items.length < page.total
        ? offset + page.items.length
        : undefined,
    enabled: Boolean(store) && Boolean(group),
  });
  const items = productsQuery.data?.pages.flatMap((page) => page.items) ?? [];
  const share = useShare();

  usePageSeo(
    store && group
      ? {
          title: `${group.name} — ${store.name} — ${settings.siteName}`,
          description:
            store.storeType === 'restaurant_menu'
              ? `Explore ${group.count} ${group.count === 1 ? 'item' : 'items'} in ${group.name}, a menu section at ${store.name}.`
              : `Explore ${group.count} ${group.count === 1 ? 'item' : 'items'} in ${group.name} at ${store.name}.`,
          image:
            assetUrl(storeMediaUrl(store.bannerKey || store.logoKey)) ??
            brandingUrl(assetUrl(settings.logoUrl)) ??
            `${window.location.origin}/banner.jpg`,
          canonical: storeCategoryPath(shopSlug, categoryParam),
          siteName: settings.siteName,
          jsonLd: {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: store.name,
                item: `${window.location.origin}${storePath(shopSlug)}`,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: group.name,
                item: `${window.location.origin}${storeCategoryPath(shopSlug, categoryParam)}`,
              },
            ],
          },
        }
      : null,
  );

  if (storeQuery.isPending && !notFound)
    return <StoreDetailLoading label="Opening the shop…" />;
  if (!store)
    return (
      <StoreDetailMissing
        title="This shop couldn’t be found."
        description="Check the address, or discover another independent shop."
        home="/"
        homeLabel="Back to discoveries"
      />
    );
  if (!group && categoriesQuery.isPending)
    return <StoreDetailLoading label="Opening the category…" />;
  if (!group && categoriesQuery.isError)
    return (
      <StoreDetailMissing
        title="This section couldn’t load."
        description="Please try again in a moment."
        home={storePath(shopSlug)}
        homeLabel={`Back to ${store.name}`}
      />
    );
  if (!group)
    return (
      <StoreDetailMissing
        title="This category isn’t available."
        description="It may have been renamed or removed by the shop owner."
        home={storePath(shopSlug)}
        homeLabel={`Back to ${store.name}`}
      />
    );

  const presentation = storePresentation(store);
  const liveOffer = shopOffer(presentation.design);
  const lbpRate = lbpRateFor(settings.lbpExchangeRate, store);
  // The section page honours the same design and rhythm as the shop page.
  const layout = presentation.design
    ? resolveCategoryLayout(presentation.design, categoryPosition, group.key)
    : catalogLayout(categoryPosition);
  const shareUrl = `${window.location.origin}${sharePath(
    storeCategoryPath(shopSlug, categoryParam),
    store,
  )}`;
  return (
    <StoreDetailShell
      store={store}
      cart={cart}
      products={items}
      notice={share.notice}
      lbpRate={lbpRate}
      offerCategoryId={
        group ? (group.key === 'uncategorized' ? null : group.key) : undefined
      }
    >
      <nav className="shop-crumbs" aria-label="Breadcrumb">
        <a className="notranslate" href={storePath(shopSlug)}>
          {store.name}
        </a>
        <span aria-hidden="true">/</span>
        <span className="notranslate" aria-current="page">
          {group.name}
        </span>
      </nav>
      <header className="shop-detail-hero">
        <div className="shop-detail-hero-copy">
          <p className="shop-detail-eyebrow">
            {presentation.restaurant ? (
              <Utensils size={13} aria-hidden="true" />
            ) : (
              <ShoppingBag size={13} aria-hidden="true" />
            )}
            {presentation.restaurant ? 'Menu section' : 'Collection'}{' '}
            {categoryPosition + 1} of {groups.length}
          </p>
          <div className="shop-detail-title-row">
            {group.imageUrl && (
              <img
                key={group.imageUrl}
                className="shop-detail-category-image"
                src={group.imageUrl}
                alt=""
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={(event) => {
                  // A dead hotlink must leave the title row tidy, not a broken
                  // image icon beside the section name.
                  event.currentTarget.hidden = true;
                }}
              />
            )}
            <h1 className="notranslate" dir="auto">
              {group.name}
            </h1>
            <span className="shop-count-pill">
              {group.count} {group.count === 1 ? 'item' : 'items'}
            </span>
            {liveOffer && offerCoversCategory(liveOffer, group.key) && (
              <ComboOfferLabel
                variant={comboLabelAt(categoryPosition)}
                percent={liveOffer.percent}
                className="shop-detail-sale-label"
              />
            )}
          </div>
        </div>
        <button
          type="button"
          className="shop-detail-share shop-glass"
          aria-label={`Share ${group.name}`}
          title="Share this section"
          disabled={share.sharing}
          onClick={() =>
            void share.share({
              title: `${group.name} — ${store.name}`,
              text:
                store.storeType === 'restaurant_menu'
                  ? `${group.name} — a menu section at ${store.name}`
                  : `${group.name} at ${store.name}`,
              url: shareUrl,
            })
          }
        >
          <Share2 size={19} aria-hidden="true" />
        </button>
      </header>
      <nav
        ref={enableMouseScrolling}
        className="shop-category-switcher"
        aria-label="Shop categories"
      >
        <a className="shop-switcher-all" href={storeMenuPath(shopSlug)}>
          <LayoutGrid size={15} aria-hidden="true" />
          All items
        </a>
        {groups.map((entry) => {
          const active = entry.key === group.key;
          return (
            <a
              key={entry.key}
              href={storeCategoryPath(shopSlug, categorySlug(entry.name))}
              aria-current={active ? 'page' : undefined}
              className={active ? 'is-active' : undefined}
            >
              <span className="notranslate">{entry.name}</span>
              <span className="shop-chip-count">{entry.count}</span>
            </a>
          );
        })}
      </nav>
      {productsQuery.isError && (
        <StatusBanner
          action="Try again"
          onAction={() => void productsQuery.refetch()}
        >
          This section couldn’t load. Please try again.
        </StatusBanner>
      )}
      {productsQuery.isPending ? (
        <CatalogLoading layout={layout} />
      ) : items.length ? (
        <CatalogItems
          products={items}
          cart={cart}
          layout={layout}
          shopSlug={shopSlug}
          lbpRate={lbpRate}
          showImages={presentation.design?.showProductImages}
          showDescriptions={presentation.design?.showProductDescriptions}
        />
      ) : (
        <div className="shop-inline-state">
          <h2>Nothing here yet.</h2>
          <p>The shop hasn’t added items to this section.</p>
          <a className="secondary-button" href={storePath(shopSlug)}>
            <span>
              Back to <span className="notranslate">{store.name}</span>
            </span>
          </a>
        </div>
      )}
      {productsQuery.hasNextPage && (
        <div className="shop-pagination">
          <p>
            Showing {items.length} of {group.count} items in this section.
          </p>
          <button
            className="secondary-button"
            disabled={productsQuery.isFetching}
            onClick={() => void productsQuery.fetchNextPage()}
          >
            {productsQuery.isFetchingNextPage ? 'Loading…' : 'Load more items'}
          </button>
        </div>
      )}
    </StoreDetailShell>
  );
}

import '../../components/storefront.css';
import '../../components/ShopCart.css';
// Loaded last so the compact stage overrides win over the storefront base
// rules they deliberately adjust.
import './DesignPreview.css';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { ArrowUpRight, Images, ShoppingBag, Utensils, X } from 'lucide-react';
import { CategoryShowcase } from '../../components/CategoryShowcase';
import { ComboOfferLabel } from '../../components/combo-labels';
import { CoverEdge } from '../../components/CoverEdge';
import { OfferBanner } from '../../components/OfferBanner';
import { StoreCarousel } from '../../components/StoreCarousel';
import { StoreAvatar } from '../../components/StoreAvatar';
import { StorePostWall } from '../../components/StorePostWall';
import { CatalogItems, ShopImage } from '../../components/catalog';
import {
  comboLabelAt,
  offerCoversCategory,
  resolveCategoryLayout,
  shopOffer,
  type StoreDesign,
} from '../../lib/design.ts';
import {
  designPreviewData,
  designPreviewLbpRate,
  previewCart,
  previewPhoto,
  previewSectionProducts,
} from '../../lib/design-preview.ts';
import {
  storePresentation,
  type MenuCategoryGroup,
} from '../../lib/storefront';
import type { OwnerStore } from './OwnerPanel';

type ShopTab = 'posts' | 'catalog';

/**
 * A real storefront page rendered with the unsaved design.
 *
 * It reuses the shop's own components and stylesheets instead of drawing grey
 * placeholders, so what the owner sees is the actual post wall, category cards,
 * hero and product grids. Nothing here talks to the API: the sample content in
 * lib/design-preview.ts paints from six local, cacheable SVG photos.
 *
 * Only the Posts / Shop tabs are interactive. Everything inside a panel is
 * `inert`, because a preview must never add to a cart, open a product page, or
 * navigate away from the design editor.
 */
export function DesignPreviewStage({
  store,
  design,
  compact = false,
  categories,
}: {
  store: OwnerStore;
  design: StoreDesign;
  /** Narrow sidebar rendering; the page still uses the real component tree. */
  compact?: boolean;
  /**
   * The owner's real sections in shop order. A custom design gives each one its
   * own layout, so the preview paints these names with sample items; without
   * them (repeating rhythms, or while the list loads) the fixture's own three
   * sections are used.
   */
  categories?: readonly { id: string; name: string }[];
}) {
  const uid = useId();
  const presentation = storePresentation({ ...store, designSettings: design });
  const restaurant = presentation.restaurant;
  const data = useMemo(() => designPreviewData(restaurant), [restaurant]);
  const cart = useMemo(() => previewCart(data.products), [data.products]);
  const postsEnabled = store.enablePostsSection !== false;
  const productsEnabled = store.enableProductsSection !== false;
  // Menu shops open on their menu, retail shops on their posts, exactly like the
  // live storefront. The owner can still switch tabs to check the other design.
  const [tab, setTab] = useState<ShopTab>(() =>
    restaurant && productsEnabled ? 'catalog' : 'posts',
  );

  const tabs: { id: ShopTab; label: string; Icon: typeof Images }[] = [];
  if (postsEnabled) tabs.push({ id: 'posts', label: 'Posts', Icon: Images });
  if (productsEnabled)
    tabs.push({
      id: 'catalog',
      label: presentation.catalogTabLabel,
      Icon: restaurant ? Utensils : ShoppingBag,
    });
  const activeTab = tabs.some((entry) => entry.id === tab)
    ? tab
    : (tabs[0]?.id ?? 'posts');

  const sections = useMemo(() => {
    const real = categories && categories.length ? categories : null;
    const groups: MenuCategoryGroup[] = real
      ? real.map((category, index) => ({
          key: category.id,
          name: category.name,
          count: 0,
          imageUrl: previewPhoto(index),
        }))
      : data.categories;
    return groups.map((group, index) => {
      const items = real
        ? previewSectionProducts(data.products, index)
        : data.products.filter((product) => product.category === group.name);
      return {
        group: { ...group, count: items.length },
        // The real section id is what a per-section override is stored
        // against, so the preview honours exactly the choice the shop uses.
        layout: resolveCategoryLayout(
          design,
          index,
          real ? group.key : undefined,
        ),
        items,
      };
    });
  }, [categories, data, design]);
  const groups = sections.map((section) => section.group);
  const totalItems = sections.reduce(
    (total, section) => total + section.items.length,
    0,
  );
  const liveOffer = shopOffer(design);

  return (
    <div
      className={`app storefront design-preview-stage${compact ? ' is-compact' : ''}`}
      style={presentation.theme as CSSProperties}
      dir="ltr"
    >
      <main className="shop-main">
        <section className={`shop-hero hero-${design.hero}`} inert>
          <div className="shop-banner">
            <ShopImage
              value={store.bannerKey || store.logoKey || undefined}
              alt=""
              eager={!compact}
              fallbackName={store.name}
            />
            {design.coverShape !== 'none' && (
              <CoverEdge shape={design.coverShape} />
            )}
          </div>
          <div className="shop-profile">
            <div className="shop-logo">
              <StoreAvatar store={store} large />
            </div>
            <div className="shop-intro">
              <div className="shop-title-row">
                <h1>
                  <span className="notranslate" dir="auto">
                    {store.name}
                  </span>
                </h1>
                {store.businessCategoryLabel && (
                  <span className="shop-category">
                    {store.businessCategoryLabel}
                  </span>
                )}
              </div>
              <p className="shop-description notranslate" dir="auto">
                {store.description?.trim() ||
                  'A little home for what you do best.'}
              </p>
            </div>
          </div>
        </section>

        <OfferBanner
          design={design}
          restaurant={presentation.restaurant}
          cartEnabled={store.enableCart !== false}
          shopName={store.name}
          shopSlug={store.slug}
          logoKey={store.logoKey}
        />

        <StoreCarousel images={store.carouselImageKeys} shopName={store.name} />

        <div className="shop-content">
          {tabs.length === 0 ? (
            <div className="shop-inline-state" role="status">
              <h2>Both sections are turned off.</h2>
              <p>
                Turn Posts or {presentation.catalogTabLabel} back on in Shop
                settings to preview its design here.
              </p>
            </div>
          ) : (
            <>
              <div
                className="shop-nav"
                role="tablist"
                aria-label="Shop content"
              >
                {tabs.map(({ id, label, Icon }) => (
                  <div className="shop-tab-group" role="presentation" key={id}>
                    <button
                      type="button"
                      id={`${uid}-tab-${id}`}
                      role="tab"
                      aria-selected={activeTab === id}
                      aria-controls={`${uid}-${id}`}
                      tabIndex={activeTab === id ? 0 : -1}
                      onClick={() => setTab(id)}
                    >
                      <Icon size={18} aria-hidden="true" />
                      {label}
                    </button>
                  </div>
                ))}
              </div>

              {postsEnabled && (
                <section
                  id={`${uid}-posts`}
                  className="shop-section shop-tabpanel shop-posts-panel"
                  role="tabpanel"
                  aria-labelledby={`${uid}-tab-posts`}
                  tabIndex={0}
                  hidden={activeTab !== 'posts'}
                >
                  {activeTab === 'posts' && (
                    <div inert>
                      <h2 className="sr-only">Posts</h2>
                      <StorePostWall
                        posts={data.posts}
                        layout={design.postsLayout}
                        onOpen={() => undefined}
                      />
                    </div>
                  )}
                </section>
              )}

              {productsEnabled && (
                <section
                  id={`${uid}-catalog`}
                  className="shop-section shop-tabpanel"
                  role="tabpanel"
                  aria-labelledby={`${uid}-tab-catalog`}
                  tabIndex={0}
                  hidden={activeTab !== 'catalog'}
                >
                  {activeTab === 'catalog' && (
                    <>
                      <div className="shop-catalog-head">
                        <div className="shop-catalog-title">
                          <h2>{restaurant ? 'Our menu' : 'Our products'}</h2>
                          <p className="shop-results">
                            {totalItems} {totalItems === 1 ? 'item' : 'items'}{' '}
                            across {sections.length}{' '}
                            {sections.length === 1 ? 'section' : 'sections'}
                          </p>
                        </div>
                      </div>
                      <div inert>
                        {design.categoryIndexStyle === 'chips' ? (
                          <div
                            className="shop-menu-chips"
                            role="group"
                            aria-label="Shop sections"
                          >
                            <button
                              type="button"
                              className="is-active"
                              tabIndex={-1}
                            >
                              All items
                              <span className="shop-chip-count">
                                {totalItems}
                              </span>
                            </button>
                            {groups.map((group) => (
                              <button
                                type="button"
                                key={group.key}
                                tabIndex={-1}
                              >
                                <span className="notranslate">
                                  {group.name}
                                </span>
                                <span className="shop-chip-count">
                                  {group.count}
                                </span>
                              </button>
                            ))}
                          </div>
                        ) : (
                          <CategoryShowcase
                            categories={groups}
                            design={design}
                            shopSlug={store.slug}
                          />
                        )}
                        <div className="shop-menu-sections">
                          {sections.map(({ group, layout, items }, index) => (
                            <section
                              className="shop-menu-section"
                              key={group.key}
                              aria-labelledby={`${uid}-menu-${group.key}`}
                            >
                              <div className="shop-menu-section-head">
                                <h3 id={`${uid}-menu-${group.key}`}>
                                  <span className="notranslate">
                                    {group.name}
                                  </span>
                                  <span className="shop-menu-count">
                                    {items.length}{' '}
                                    {items.length === 1 ? 'item' : 'items'}
                                  </span>
                                  {liveOffer &&
                                    design.categoryIndexStyle === 'chips' &&
                                    offerCoversCategory(
                                      liveOffer,
                                      group.key,
                                    ) && (
                                      <ComboOfferLabel
                                        variant={comboLabelAt(index)}
                                        percent={liveOffer.percent}
                                        className="shop-menu-sale"
                                      />
                                    )}
                                </h3>
                                <span
                                  className="shop-menu-section-link"
                                  aria-hidden="true"
                                >
                                  View section
                                  <ArrowUpRight size={15} aria-hidden="true" />
                                </span>
                              </div>
                              <CatalogItems
                                products={items}
                                cart={cart}
                                layout={layout}
                                shopSlug={store.slug}
                                lbpRate={
                                  store.showPricesInLbp
                                    ? designPreviewLbpRate
                                    : null
                                }
                                showImages={design.showProductImages}
                                showDescriptions={
                                  design.showProductDescriptions
                                }
                              />
                            </section>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}

/**
 * The full-screen review screen. A native modal dialog keeps focus inside,
 * closes on Escape, and works with a phone's own viewport, so mobile owners
 * see the genuine responsive layout before they save.
 */
export function DesignPreviewDialog({
  store,
  design,
  categories,
  dirty,
  busy,
  error,
  onClose,
  onSave,
}: {
  store: OwnerStore;
  design: StoreDesign;
  categories?: readonly { id: string; name: string }[];
  dirty: boolean;
  busy: boolean;
  error?: string;
  onClose: () => void;
  onSave: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="design-preview-dialog"
      aria-label="Live shop preview"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // A click on the native backdrop targets the dialog itself; the shell
        // fills the dialog, so a click inside it never closes the review.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="design-preview-dialog-shell">
        <header className="design-preview-dialog-head">
          <div className="design-preview-dialog-title">
            <strong>Live preview</strong>
            <small>
              {dirty
                ? 'Your layout with sample content — save to publish these changes.'
                : 'Your live layout, shown with sample content.'}
            </small>
          </div>
          <div className="design-preview-dialog-actions">
            {dirty && (
              <button
                type="button"
                className="panel-primary"
                onClick={onSave}
                disabled={busy}
              >
                {busy ? 'Saving…' : 'Save design'}
              </button>
            )}
            <button type="button" className="panel-secondary" onClick={onClose}>
              <X size={16} aria-hidden="true" /> Close
            </button>
          </div>
        </header>
        {error && (
          <p className="design-preview-dialog-error" role="alert">
            {error}
          </p>
        )}
        <div className="design-preview-dialog-body">
          <div className="design-preview-dialog-stage">
            <DesignPreviewStage
              store={store}
              design={design}
              categories={categories}
            />
          </div>
        </div>
      </div>
    </dialog>
  );
}

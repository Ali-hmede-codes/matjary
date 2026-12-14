import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/cairo';
import '@fontsource-variable/dm-sans';
import '../styles.css';
import './preview.css';
import { DesignPreviewStage } from '../features/dashboard/DesignPreview';
import type { OwnerStore } from '../features/dashboard/OwnerPanel';
import { normalizeDesign } from '../lib/design.ts';
import { previewPhoto } from '../lib/design-preview.ts';

// A developer-only stage for the design studio's live preview. It renders the
// exact same component the dashboard does, with the design taken from the URL,
// so every layout can be inspected at desktop and phone widths without signing
// in. `npm run dev` serves it at /design-preview.html.
const params = new URLSearchParams(window.location.search);
const restaurant = params.get('type') === 'menu';
const compact = params.get('compact') === '1';
const design = normalizeDesign({
  palette: params.get('palette'),
  typography: params.get('typography'),
  shape: params.get('shape'),
  density: params.get('density'),
  hero: params.get('hero'),
  coverShape: params.get('cover'),
  postsLayout: params.get('posts'),
  catalogLayout: params.get('layout'),
  accentLayout: params.get('accent'),
  thirdLayout: params.get('third'),
  rhythm: params.get('rhythm'),
  categoryIndexStyle: params.get('categories'),
  offerEnabled: params.get('offer') === '1',
  offerPercent: Number(params.get('percent') ?? '') || undefined,
  offerScope: params.get('scope') === 'categories' ? 'categories' : 'all',
  offerCategoryIds: params.get('categories')?.split(',').filter(Boolean),
  offerEndsAt: params.get('ends') || undefined,
  showCategoryImages: params.get('images') !== '0',
  showCategoryAction: params.get('action') !== '0',
  splitCategoryTitle: params.get('split') !== '0',
  showProductImages: params.get('productImages') !== '0',
  showProductDescriptions: params.get('descriptions') !== '0',
});

const store: OwnerStore = {
  id: 'design-preview-store',
  name: params.get('name') || 'Olive & Oak',
  slug: 'olive-and-oak',
  description:
    params.get('description') ||
    'Small-batch pantry goods, ceramics and flowers from the Bekaa valley.',
  brandColor: params.get('brand') || '#254e40',
  storeType: restaurant ? 'restaurant_menu' : 'ecommerce',
  businessCategory: restaurant ? 'cafe_bakery' : 'home_lifestyle',
  businessCategoryLabel: restaurant ? 'Café & bakery' : 'Home & lifestyle',
  designSettings: design,
  hasVerificationBadge: params.get('verified') !== '0',
  status: 'active',
  trashedAt: null,
  enableCart: true,
  enableWhatsAppCheckout: false,
  enablePostsSection: params.get('postsOff') !== '1',
  enableProductsSection: params.get('productsOff') !== '1',
  showPricesInLbp: params.get('lbp') === '1',
  logoKey: null,
  bannerKey: null,
  carouselImageKeys: [previewPhoto(0), previewPhoto(1), previewPhoto(2)],
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div
      className={
        compact ? 'design-preview-bench-phone' : 'design-preview-bench-page'
      }
    >
      <DesignPreviewStage store={store} design={design} compact={compact} />
    </div>
  </StrictMode>,
);

import { contrastColor } from './website.ts';
import {
  catalogLayoutInfo,
  catalogLayouts,
  type CatalogLayout,
} from './catalog-layouts.ts';

// The product-section grids live in their own plain-data catalogue: the studio
// and the storefront both read it, while each grid's React component sits in
// frontend/src/components/catalog/layouts/. Re-exported here so the saved
// design shape stays one import.
export {
  catalogLayoutGroupInfo,
  catalogLayoutGroupOf,
  catalogLayoutGroups,
  catalogLayoutInfo,
  catalogLayouts,
} from './catalog-layouts.ts';
export type { CatalogLayout, CatalogLayoutGroup } from './catalog-layouts.ts';

// ---------------------------------------------------------------------------
// Saved shape
// ---------------------------------------------------------------------------
// The API stores this inside stores.design_settings (JSON). Every value is a
// small, code-owned key: an unknown or stale key falls back instead of breaking
// a live shop page. Keep the key lists in sync with
// backend/apps/api/src/modules/stores/dto/store-design.dto.ts.
export const designTemplates = [
  'atelier',
  'boutique',
  'bloom',
  'editorial',
  'studio',
  'noir',
  'bazaar',
  'table',
  'roast',
  'fresh',
  'arcade',
  'pulse',
] as const;
export type DesignTemplate = (typeof designTemplates)[number];

export const designPalettes = [
  'ivory',
  'sand',
  'blush',
  'sage',
  'ocean',
  'clay',
  'mono',
  'night',
] as const;
export type DesignPalette = (typeof designPalettes)[number];

/** The three page colors a storefront paints; custom values override a palette. */
export interface DesignColorSet {
  surface: string;
  ink: string;
  accent: string;
}

export const designTypographies = [
  'modern',
  'editorial',
  'warm',
  'display',
  'mono',
] as const;
export type DesignTypography = (typeof designTypographies)[number];

export const designShapes = ['soft', 'round', 'pill', 'sharp'] as const;
export type DesignShape = (typeof designShapes)[number];

export const designDensities = ['airy', 'balanced', 'compact'] as const;
export type DesignDensity = (typeof designDensities)[number];

export const designHeroes = [
  'classic',
  'split',
  'poster',
  'minimal',
  'immersive',
] as const;
export type DesignHero = (typeof designHeroes)[number];

// The 16 cut-out cover edges from the studio reference, plus the straight
// baseline. Split is deliberately absent: the owner asked for every other
// design and no split edge.
export const coverShapes = [
  'none',
  'waves',
  'fanOpacity',
  'triangle',
  'tiltOpacity',
  'drops',
  'curve',
  'wavesBrush',
  'pyramids',
  'tilt',
  'triangleAsymmetrical',
  'wavesPattern',
  'book',
  'clouds',
  'zigzag',
  'mountains',
  'curveAsymmetrical',
] as const;
export type CoverShape = (typeof coverShapes)[number];

export const postLayouts = [
  'grid',
  'masonry',
  'rail',
  'spotlight',
  'mosaic',
  'modular',
  'frames',
  'wall',
  'list',
  'stack',
  'rows',
  'cover',
  'tiles',
  'reel',
  'stagger',
  'drift',
] as const;
export type PostLayout = (typeof postLayouts)[number];

// Section rhythm is deliberately simple: one style everywhere, a repeating
// group of two or three styles, or a hand-picked layout per section. `custom`
// still falls back to layout 1 for a section the owner has not chosen yet.
export const designRhythms = ['same', 'repeat2', 'repeat3', 'custom'] as const;
export type DesignRhythm = (typeof designRhythms)[number];

// ---------------------------------------------------------------------------
// Category directory
// ---------------------------------------------------------------------------
// The shop page can open with a directory of the owner's categories. Each card
// uses the category's own image link and the category name, so the cards work
// for a menu and for a product shop alike. `chips` keeps the classic storefront
// (no directory cards).
export const categoryIndexStyles = [
  'chips',
  'poster',
  'split',
  'tinted',
  'compact',
  'banner',
] as const;
export type CategoryIndexStyle = (typeof categoryIndexStyles)[number];

export const categoryIndexStyleInfo: Record<
  CategoryIndexStyle,
  { label: string; hint: string; ratio: string | null }
> = {
  chips: {
    label: 'Classic chips',
    hint: 'The familiar filter row, with no category cards.',
    ratio: null,
  },
  poster: {
    label: 'Poster cards',
    hint: 'Full-bleed photos with the name on the image; scroll sideways.',
    ratio: '1.72:1',
  },
  split: {
    label: 'Light cards',
    hint: 'A light card with a photo window and dark type.',
    ratio: '1.72:1',
  },
  tinted: {
    label: 'Tinted cards',
    hint: 'The photo behind a brand-coloured wash.',
    ratio: '1.72:1',
  },
  compact: {
    label: 'Compact cards',
    hint: 'Smaller square cards for shops with many categories; scroll sideways.',
    ratio: '1:1',
  },
  banner: {
    label: 'Wide banners',
    hint: 'One wide card at a time, like a cover; scroll sideways.',
    ratio: '3.1:1',
  },
};

export interface DesignCategoryLayout {
  categoryId: string;
  layout: CatalogLayout;
}

// ---------------------------------------------------------------------------
// Shop sale
// ---------------------------------------------------------------------------
// One percentage for the whole shop or selected categories. The storefront
// paints it as a coupon ticket and, when the shop has a cart, the cart API
// applies it only to the eligible lines. The sale is stored inside the design
// JSON so a shop page and its cart read the same value without another request.
export const shopOfferMinPercent = 1;
export const shopOfferMaxPercent = 90;
export const shopOfferDefaultPercent = 10;
export const shopOfferTitleLimit = 48;
export const shopOfferNoteLimit = 120;
export const shopOfferCategoryLimit = 200;

// The sale banner's visual design. `ticket` is the original cream ticket;
// `shopping` is the white-stub coupon; `seal` is the rounded coupon with a
// wavy discount seal and barcode. The saved key only chooses the artwork.
export const offerDesigns = ['ticket', 'shopping', 'seal'] as const;
export type OfferDesign = (typeof offerDesigns)[number];
export const offerDesignInfo: Record<
  OfferDesign,
  { label: string; hint: string }
> = {
  ticket: {
    label: 'Sale ticket',
    hint: 'Cream paper ticket with a discount stub.',
  },
  shopping: {
    label: 'Shopping coupon',
    hint: 'A white savings stub beside a bold coupon body.',
  },
  seal: {
    label: 'Coupon seal',
    hint: 'Rounded ticket with a wavy discount seal and barcode.',
  },
};

// The sticker pack used to mark sale categories. These keys mirror the six
// Combo Offer label components and cycle in this order through the category
// directory, so labels stay consistent across the shop page and section pages.
export const comboLabelVariants = [
  'blob',
  'diamond',
  'stack',
  'split',
  'frame',
  'circle',
] as const;
export type ComboLabelVariant = (typeof comboLabelVariants)[number];

export type ShopOfferScope = 'all' | 'categories';

export interface ShopOffer {
  percent: number;
  title: string;
  note: string;
  scope: ShopOfferScope;
  categoryIds: string[];
  /** Calendar day (YYYY-MM-DD) the sale ends, or null for an open-ended sale. */
  endsAt: string | null;
}

/** Raw JSON as returned by the API; every field is untrusted. */
export interface DesignSettingsInput {
  template?: string | null;
  palette?: string | null;
  customColors?: {
    surface?: string | null;
    ink?: string | null;
    accent?: string | null;
  } | null;
  typography?: string | null;
  shape?: string | null;
  density?: string | null;
  hero?: string | null;
  coverShape?: string | null;
  postsLayout?: string | null;
  catalogLayout?: string | null;
  accentLayout?: string | null;
  thirdLayout?: string | null;
  rhythm?: string | null;
  categoryLayouts?:
    { categoryId?: string | null; layout?: string | null }[] | null;
  categoryIndexStyle?: string | null;
  showCategoryImages?: boolean | null;
  showCategoryAction?: boolean | null;
  splitCategoryTitle?: boolean | null;
  offerEnabled?: boolean | null;
  offerPercent?: number | null;
  offerTitle?: string | null;
  offerNote?: string | null;
  offerScope?: string | null;
  offerCategoryIds?: string[] | null;
  offerEndsAt?: string | null;
  offerDesign?: string | null;
  showProductImages?: boolean | null;
  showProductDescriptions?: boolean | null;
}

/** Fully resolved design, safe to pass straight into components. */
export interface StoreDesign {
  template: DesignTemplate;
  palette: DesignPalette;
  customColors: DesignColorSet | null;
  typography: DesignTypography;
  shape: DesignShape;
  density: DesignDensity;
  hero: DesignHero;
  coverShape: CoverShape;
  postsLayout: PostLayout;
  catalogLayout: CatalogLayout;
  accentLayout: CatalogLayout;
  thirdLayout: CatalogLayout;
  rhythm: DesignRhythm;
  categoryLayouts: DesignCategoryLayout[];
  categoryIndexStyle: CategoryIndexStyle;
  showCategoryImages: boolean;
  showCategoryAction: boolean;
  splitCategoryTitle: boolean;
  offerEnabled: boolean;
  offerPercent: number;
  offerTitle: string;
  offerNote: string;
  offerScope: ShopOfferScope;
  offerCategoryIds: string[];
  offerEndsAt: string;
  offerDesign: OfferDesign;
  showProductImages: boolean;
  showProductDescriptions: boolean;
}

/** Normalize a 3- or 6-digit hex color; null when the value is not one. */
export function normalizeHexColor(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const match = /^#?([\da-f]{3}|[\da-f]{6})$/iu.exec(value.trim());
  if (!match) return null;
  const hex = match[1]!.toLowerCase();
  return `#${hex.length === 3 ? [...hex].map((char) => char + char).join('') : hex}`;
}

// ---------------------------------------------------------------------------
// Vocabulary
// ---------------------------------------------------------------------------

const paletteTokens: Record<
  DesignPalette,
  { surface: string; ink: string; accent: string; label: string }
> = {
  ivory: {
    surface: '#fffdf7',
    ink: '#211f1a',
    accent: '#b98a4b',
    label: 'Ivory',
  },
  sand: {
    surface: '#f8f2e7',
    ink: '#2c261d',
    accent: '#9c6b3f',
    label: 'Sand',
  },
  blush: {
    surface: '#fdf4f2',
    ink: '#382a2c',
    accent: '#b76b7a',
    label: 'Blush',
  },
  sage: {
    surface: '#f5f8f2',
    ink: '#212a22',
    accent: '#6f8a5f',
    label: 'Sage',
  },
  ocean: {
    surface: '#f2f7f9',
    ink: '#16262c',
    accent: '#3f7d8f',
    label: 'Ocean',
  },
  clay: {
    surface: '#fbf3ea',
    ink: '#33241a',
    accent: '#a45f3a',
    label: 'Clay',
  },
  mono: {
    surface: '#ffffff',
    ink: '#101010',
    accent: '#101010',
    label: 'Mono',
  },
  night: {
    surface: '#15171c',
    ink: '#f3f0e8',
    accent: '#d7c7a5',
    label: 'Night',
  },
};

function normalizedCustomColors(
  value: DesignSettingsInput['customColors'],
  palette: DesignPalette,
): DesignColorSet | null {
  if (!value || typeof value !== 'object') return null;
  const base = paletteTokens[palette];
  const surface = normalizeHexColor(value.surface);
  const ink = normalizeHexColor(value.ink);
  const accent = normalizeHexColor(value.accent);
  if (!surface && !ink && !accent) return null;
  return {
    surface: surface ?? base.surface,
    ink: ink ?? base.ink,
    accent: accent ?? base.accent,
  };
}

/** The colors the storefront paints: custom values win over the palette. */
export function designColors(design: StoreDesign): DesignColorSet {
  if (design.customColors) return design.customColors;
  const palette = paletteTokens[design.palette];
  return {
    surface: palette.surface,
    ink: palette.ink,
    accent: palette.accent,
  };
}

const typographyTokens: Record<
  DesignTypography,
  {
    label: string;
    display: string;
    body: string;
    weight: string;
    spacing: string;
  }
> = {
  modern: {
    label: 'Modern sans',
    display: "'DM Sans Variable', 'Cairo Variable', system-ui, sans-serif",
    body: "'DM Sans Variable', 'Cairo Variable', system-ui, sans-serif",
    weight: '700',
    spacing: '-0.02em',
  },
  editorial: {
    label: 'Editorial serif',
    display:
      "'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif",
    body: "'DM Sans Variable', 'Cairo Variable', system-ui, sans-serif",
    weight: '600',
    spacing: '-0.01em',
  },
  warm: {
    label: 'Warm humanist',
    display: "'Cairo Variable', 'Segoe UI', 'DM Sans Variable', sans-serif",
    body: "'DM Sans Variable', 'Cairo Variable', system-ui, sans-serif",
    weight: '700',
    spacing: '0em',
  },
  display: {
    label: 'Display serif',
    display: "'Bodoni MT', Didot, 'Playfair Display', Georgia, serif",
    body: "'DM Sans Variable', 'Cairo Variable', system-ui, sans-serif",
    weight: '500',
    spacing: '0.005em',
  },
  mono: {
    label: 'Studio mono',
    display:
      "'Cascadia Code', 'SFMono-Regular', Consolas, 'Liberation Mono', monospace",
    body: "'DM Sans Variable', 'Cairo Variable', system-ui, sans-serif",
    weight: '600',
    spacing: '-0.03em',
  },
};

const shapeTokens: Record<
  DesignShape,
  { label: string; radius: string; tile: string; control: string; note: string }
> = {
  soft: {
    label: 'Soft',
    radius: '20px',
    tile: '14px',
    control: '12px',
    note: 'Gentle, familiar corners.',
  },
  round: {
    label: 'Round',
    radius: '28px',
    tile: '22px',
    control: '16px',
    note: 'Friendly and generous.',
  },
  pill: {
    label: 'Pill',
    radius: '30px',
    tile: '24px',
    control: '999px',
    note: 'Rounded controls everywhere.',
  },
  sharp: {
    label: 'Sharp',
    radius: '3px',
    tile: '2px',
    control: '2px',
    note: 'Editorial, architectural edges.',
  },
};

const densityTokens: Record<
  DesignDensity,
  { label: string; gap: string; pad: string; note: string }
> = {
  airy: {
    label: 'Airy',
    gap: '46px',
    pad: '26px',
    note: 'Lots of breathing room.',
  },
  balanced: {
    label: 'Balanced',
    gap: '32px',
    pad: '20px',
    note: 'Comfortable everyday spacing.',
  },
  compact: {
    label: 'Compact',
    gap: '22px',
    pad: '14px',
    note: 'More on screen at once.',
  },
};

/**
 * Each post wall's picture frames. The ratio is the shape the wall crops every
 * photo to; a layout with several frame sizes lists all of them, because one
 * uploaded photo is reused for every slot. Keep these values in sync with
 * components/StorePostWall.css and StorePage.css.
 */
export const postLayoutInfo: Record<
  PostLayout,
  { label: string; hint: string; ratio: string }
> = {
  grid: { label: 'Grid', hint: 'Even, clean portrait tiles.', ratio: '3:4' },
  masonry: {
    label: 'Masonry',
    hint: 'Mixed heights, gallery flow.',
    ratio: '3:4 · 1:1 · 4:5',
  },
  rail: {
    label: 'Rail',
    hint: 'A swipeable strip of posts.',
    ratio: '3:4',
  },
  spotlight: {
    label: 'Spotlight',
    hint: 'The newest post gets a double frame.',
    ratio: '1:1 · 3:4',
  },
  mosaic: {
    label: 'Mosaic',
    hint: 'Bold mixed-size collage.',
    ratio: '3:4 · 4:5',
  },
  modular: {
    label: 'Modular',
    hint: 'A large module, a wide strip and small squares, repeating.',
    ratio: '1:1 · 2:1',
  },
  frames: {
    label: 'Frames',
    hint: 'Framed, spaced-out gallery prints.',
    ratio: '4:5',
  },
  wall: {
    label: 'Wall',
    hint: 'Dense square tiles, edge to edge.',
    ratio: '1:1',
  },
  list: {
    label: 'List',
    hint: 'Rows with a thumbnail and the post title.',
    ratio: '1:1',
  },
  stack: {
    label: 'Stack',
    hint: 'Cinematic 16:9 posts, one under another.',
    ratio: '16:9',
  },
  rows: {
    label: 'Rows',
    hint: 'Wide 3:1 strips, stacked for a reading flow.',
    ratio: '3:1',
  },
  cover: {
    label: 'Cover',
    hint: 'A full-width cover post, then a grid.',
    ratio: '16:7 · 3:4',
  },
  tiles: {
    label: 'Photo tiles',
    hint: 'Full 4:3 photos in a tidy, compact grid.',
    ratio: '4:3',
  },
  reel: {
    label: 'Reel',
    hint: 'A 4:3 strip that scrolls sideways.',
    ratio: '4:3',
  },
  stagger: {
    label: 'Staggered',
    hint: '4:3 tiles with an offset, editorial rhythm.',
    ratio: '4:3',
  },
  drift: {
    label: 'Drift',
    hint: 'A 4:3 strip that drifts on its own. Hover or pause to stop it.',
    ratio: '4:3',
  },
};

export const rhythmInfo: Record<DesignRhythm, { label: string; hint: string }> =
  {
    same: {
      label: 'All sections same',
      hint: 'Every section uses layout 1.',
    },
    repeat2: {
      label: '2 layouts repeating',
      hint: 'Layout 1, layout 2, then repeat.',
    },
    repeat3: {
      label: '3 layouts repeating',
      hint: 'Layout 1, 2, 3, then repeat.',
    },
    custom: {
      label: 'Custom per section',
      hint: 'Choose a layout for every section.',
    },
  };

export interface DesignPreset {
  id: DesignTemplate;
  name: string;
  tagline: string;
  bestFor: string;
  palette: DesignPalette;
  typography: DesignTypography;
  shape: DesignShape;
  density: DesignDensity;
  hero: DesignHero;
  postsLayout: PostLayout;
  catalogLayout: CatalogLayout;
  accentLayout: CatalogLayout;
  thirdLayout: CatalogLayout;
  rhythm: DesignRhythm;
}

// Twelve starting points, each a complete system rather than a colour swap.
export const designPresets: readonly DesignPreset[] = [
  {
    id: 'atelier',
    name: 'Atelier',
    tagline: 'An editorial gallery for considered brands.',
    bestFor: 'Fashion · beauty · objects',
    palette: 'ivory',
    typography: 'editorial',
    shape: 'soft',
    density: 'airy',
    hero: 'poster',
    postsLayout: 'frames',
    catalogLayout: 'gallery',
    accentLayout: 'featured',
    thirdLayout: 'cards',
    rhythm: 'repeat2',
  },
  {
    id: 'boutique',
    name: 'Boutique',
    tagline: 'Curated, calm, and product-first.',
    bestFor: 'Clothing · accessories',
    palette: 'sand',
    typography: 'editorial',
    shape: 'round',
    density: 'airy',
    hero: 'classic',
    postsLayout: 'spotlight',
    catalogLayout: 'featured',
    accentLayout: 'cards',
    thirdLayout: 'list',
    rhythm: 'repeat2',
  },
  {
    id: 'bloom',
    name: 'Bloom',
    tagline: 'Soft shapes with a romantic glow.',
    bestFor: 'Makeup · flowers · gifts',
    palette: 'blush',
    typography: 'warm',
    shape: 'pill',
    density: 'airy',
    hero: 'immersive',
    postsLayout: 'masonry',
    catalogLayout: 'gallery',
    accentLayout: 'cards',
    thirdLayout: 'featured',
    rhythm: 'repeat2',
  },
  {
    id: 'editorial',
    name: 'Editorial',
    tagline: 'Magazine rhythm and generous whitespace.',
    bestFor: 'Studios · design · photography',
    palette: 'ivory',
    typography: 'display',
    shape: 'sharp',
    density: 'airy',
    hero: 'split',
    postsLayout: 'mosaic',
    catalogLayout: 'list',
    accentLayout: 'gallery',
    thirdLayout: 'menu',
    rhythm: 'repeat3',
  },
  {
    id: 'studio',
    name: 'Studio',
    tagline: 'Minimal, quiet, gallery-clean.',
    bestFor: 'Any shop that loves less',
    palette: 'ivory',
    typography: 'modern',
    shape: 'soft',
    density: 'balanced',
    hero: 'minimal',
    postsLayout: 'grid',
    catalogLayout: 'cards',
    accentLayout: 'list',
    thirdLayout: 'gallery',
    rhythm: 'same',
  },
  {
    id: 'noir',
    name: 'Noir',
    tagline: 'High contrast with a sharp attitude.',
    bestFor: 'Streetwear · barbers · nightlife',
    palette: 'mono',
    typography: 'display',
    shape: 'sharp',
    density: 'compact',
    hero: 'minimal',
    postsLayout: 'mosaic',
    catalogLayout: 'featured',
    accentLayout: 'compact',
    thirdLayout: 'list',
    rhythm: 'same',
  },
  {
    id: 'bazaar',
    name: 'Bazaar',
    tagline: 'Vivid, handmade, full of life.',
    bestFor: 'Handmade · markets · variety',
    palette: 'clay',
    typography: 'warm',
    shape: 'soft',
    density: 'compact',
    hero: 'poster',
    postsLayout: 'masonry',
    catalogLayout: 'gallery',
    accentLayout: 'list',
    thirdLayout: 'shelves',
    rhythm: 'repeat3',
  },
  {
    id: 'table',
    name: 'Table',
    tagline: 'A beautifully readable menu.',
    bestFor: 'Restaurants · bistros',
    palette: 'sand',
    typography: 'editorial',
    shape: 'soft',
    density: 'balanced',
    hero: 'classic',
    postsLayout: 'grid',
    catalogLayout: 'menu',
    accentLayout: 'cards',
    thirdLayout: 'compact',
    rhythm: 'repeat3',
  },
  {
    id: 'roast',
    name: 'Roast',
    tagline: 'Warm, cosy, made for coffee.',
    bestFor: 'Cafés · bakeries',
    palette: 'clay',
    typography: 'warm',
    shape: 'round',
    density: 'compact',
    hero: 'split',
    postsLayout: 'rail',
    catalogLayout: 'shelves',
    accentLayout: 'menu',
    thirdLayout: 'cards',
    rhythm: 'repeat3',
  },
  {
    id: 'fresh',
    name: 'Fresh',
    tagline: 'Bright, tidy, easy to shop.',
    bestFor: 'Groceries · organic · daily',
    palette: 'sage',
    typography: 'modern',
    shape: 'round',
    density: 'compact',
    hero: 'split',
    postsLayout: 'tiles',
    catalogLayout: 'shelves',
    accentLayout: 'compact',
    thirdLayout: 'cards',
    rhythm: 'repeat2',
  },
  {
    id: 'arcade',
    name: 'Arcade',
    tagline: 'Bold type and a little drama.',
    bestFor: 'Services · events · entertainment',
    palette: 'night',
    typography: 'display',
    shape: 'sharp',
    density: 'balanced',
    hero: 'poster',
    postsLayout: 'reel',
    catalogLayout: 'cards',
    accentLayout: 'menu',
    thirdLayout: 'gallery',
    rhythm: 'repeat2',
  },
  {
    id: 'pulse',
    name: 'Pulse',
    tagline: 'A quiet 4:3 window that keeps moving.',
    bestFor: 'Drops · streetwear · coffee',
    palette: 'ocean',
    typography: 'modern',
    shape: 'round',
    density: 'compact',
    hero: 'minimal',
    postsLayout: 'drift',
    catalogLayout: 'cards',
    accentLayout: 'compact',
    thirdLayout: 'featured',
    rhythm: 'repeat2',
  },
];

// ---------------------------------------------------------------------------
// Resolution
// ---------------------------------------------------------------------------

export const defaultDesign: StoreDesign = {
  template: 'studio',
  palette: 'ivory',
  customColors: null,
  typography: 'modern',
  shape: 'soft',
  density: 'balanced',
  hero: 'classic',
  coverShape: 'none',
  postsLayout: 'grid',
  catalogLayout: 'cards',
  accentLayout: 'list',
  thirdLayout: 'gallery',
  rhythm: 'same',
  categoryLayouts: [],
  categoryIndexStyle: 'chips',
  showCategoryImages: true,
  showCategoryAction: true,
  splitCategoryTitle: true,
  offerEnabled: false,
  offerPercent: shopOfferDefaultPercent,
  offerTitle: '',
  offerNote: '',
  offerScope: 'all',
  offerCategoryIds: [],
  offerEndsAt: '',
  offerDesign: 'ticket',
  showProductImages: true,
  showProductDescriptions: true,
};

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

/**
 * True when a row carries studio keys. Rows saved by older builds only hold
 * legacy color fields; those shops must keep the classic storefront instead of
 * suddenly rendering an empty default template.
 */
export function hasSavedDesign(settings?: unknown): boolean {
  if (!settings || typeof settings !== 'object') return false;
  const value = settings as Record<string, unknown>;
  return (
    typeof value.template === 'string' ||
    typeof value.palette === 'string' ||
    typeof value.typography === 'string' ||
    typeof value.shape === 'string' ||
    typeof value.density === 'string' ||
    typeof value.hero === 'string' ||
    typeof value.coverShape === 'string' ||
    typeof value.postsLayout === 'string' ||
    typeof value.catalogLayout === 'string' ||
    typeof value.accentLayout === 'string' ||
    typeof value.rhythm === 'string' ||
    typeof value.categoryIndexStyle === 'string' ||
    typeof value.offerDesign === 'string' ||
    typeof value.offerEnabled === 'boolean' ||
    Array.isArray(value.categoryLayouts) ||
    (typeof value.customColors === 'object' && value.customColors !== null)
  );
}

function pick<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return typeof value === 'string' &&
    (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function categoryOverrides(
  value: DesignSettingsInput['categoryLayouts'],
): DesignCategoryLayout[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const overrides: DesignCategoryLayout[] = [];
  for (const entry of value) {
    const categoryId = entry?.categoryId;
    if (typeof categoryId !== 'string' || !uuidPattern.test(categoryId))
      continue;
    if (seen.has(categoryId)) continue;
    seen.add(categoryId);
    overrides.push({
      categoryId,
      layout: pick(entry?.layout, catalogLayouts, 'list'),
    });
    if (overrides.length >= 200) break;
  }
  return overrides;
}

/**
 * The earlier studio stored `alternate`, `every2`, `every3`, `uniform` and
 * `custom`. Map the repeating ones onto the two-style rhythm; `custom` already
 * meant per-section overrides, so it keeps its meaning. Anything unknown falls
 * back to the studio default.
 */
function normalizedRhythm(value: unknown): DesignRhythm {
  if (
    value === 'same' ||
    value === 'repeat2' ||
    value === 'repeat3' ||
    value === 'custom'
  )
    return value;
  if (value === 'alternate' || value === 'every2' || value === 'every3')
    return 'repeat2';
  return defaultDesign.rhythm;
}

/**
 * The offer percentage is the one number the cart also reads. An out-of-range
 * or malformed value falls back to the default rather than inventing a sale.
 */
function normalizedOfferPercent(value: unknown): number {
  return typeof value === 'number' &&
    Number.isInteger(value) &&
    value >= shopOfferMinPercent &&
    value <= shopOfferMaxPercent
    ? value
    : shopOfferDefaultPercent;
}

function offerText(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.trim().slice(0, limit) : '';
}

function normalizedOfferEndsAt(value: unknown): string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value))
    return '';
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? value
    : '';
}

function offerCategorySelection(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const entry of value) {
    if (typeof entry !== 'string' || !uuidPattern.test(entry)) continue;
    if (seen.has(entry)) continue;
    seen.add(entry);
    ids.push(entry);
    if (ids.length >= shopOfferCategoryLimit) break;
  }
  return ids;
}

/**
 * Turn whatever is stored in the JSON column into a complete design. Older
 * shops with no settings get the legacy storefront (callers check for null
 * first); malformed keys inside a saved row fall back one by one.
 */
export function normalizeDesign(
  settings?: DesignSettingsInput | null,
): StoreDesign {
  const raw = settings ?? {};
  const palette = pick(raw.palette, designPalettes, defaultDesign.palette);
  return {
    template: pick(raw.template, designTemplates, defaultDesign.template),
    palette,
    customColors: normalizedCustomColors(raw.customColors, palette),
    typography: pick(
      raw.typography,
      designTypographies,
      defaultDesign.typography,
    ),
    shape: pick(raw.shape, designShapes, defaultDesign.shape),
    density: pick(raw.density, designDensities, defaultDesign.density),
    hero: pick(raw.hero, designHeroes, defaultDesign.hero),
    coverShape: pick(raw.coverShape, coverShapes, defaultDesign.coverShape),
    postsLayout: pick(raw.postsLayout, postLayouts, defaultDesign.postsLayout),
    catalogLayout: pick(
      raw.catalogLayout,
      catalogLayouts,
      defaultDesign.catalogLayout,
    ),
    accentLayout: pick(
      raw.accentLayout,
      catalogLayouts,
      defaultDesign.accentLayout,
    ),
    thirdLayout: pick(
      raw.thirdLayout,
      catalogLayouts,
      defaultDesign.thirdLayout,
    ),
    rhythm: normalizedRhythm(raw.rhythm),
    categoryLayouts: categoryOverrides(raw.categoryLayouts),
    categoryIndexStyle: pick(
      raw.categoryIndexStyle,
      categoryIndexStyles,
      defaultDesign.categoryIndexStyle,
    ),
    showCategoryImages: raw.showCategoryImages !== false,
    showCategoryAction: raw.showCategoryAction !== false,
    splitCategoryTitle: raw.splitCategoryTitle !== false,
    offerEnabled: raw.offerEnabled === true,
    offerPercent: normalizedOfferPercent(raw.offerPercent),
    offerTitle: offerText(raw.offerTitle, shopOfferTitleLimit),
    offerNote: offerText(raw.offerNote, shopOfferNoteLimit),
    offerScope: raw.offerScope === 'categories' ? 'categories' : 'all',
    offerCategoryIds: offerCategorySelection(raw.offerCategoryIds),
    offerEndsAt: normalizedOfferEndsAt(raw.offerEndsAt),
    offerDesign: pick(raw.offerDesign, offerDesigns, defaultDesign.offerDesign),
    showProductImages: raw.showProductImages !== false,
    showProductDescriptions: raw.showProductDescriptions !== false,
  };
}

/**
 * The live shop sale, or null when the owner has not enabled one (or the sale
 * has ended / a category sale has no categories). Callers paint the coupon and
 * the cart note from this one shape, so the percent a shopper reads is always
 * the percent the cart is allowed to charge.
 */
export function shopOffer(
  design: StoreDesign | null | undefined,
  now: Date = new Date(),
): ShopOffer | null {
  if (!design?.offerEnabled) return null;
  const percent = normalizedOfferPercent(design.offerPercent);
  const scope: ShopOfferScope =
    design.offerScope === 'categories' ? 'categories' : 'all';
  const endsAt = normalizedOfferEndsAt(design.offerEndsAt) || null;
  // A date-only end is inclusive, matching the backend and the "valid until"
  // line on the coupon.
  if (endsAt && endsAt < now.toISOString().slice(0, 10)) return null;
  const categoryIds =
    scope === 'categories'
      ? offerCategorySelection(design.offerCategoryIds)
      : [];
  if (scope === 'categories' && categoryIds.length === 0) return null;
  return {
    percent,
    title: design.offerTitle,
    note: design.offerNote,
    scope,
    categoryIds,
    endsAt,
  };
}

/**
 * True when the live sale discounts a category. A shop-wide sale covers every
 * category (including uncategorised items); a category sale only covers its
 * selected ids. Missing ids never widen a category sale.
 */
export function offerCoversCategory(
  offer: ShopOffer | null | undefined,
  categoryId?: string | null,
): boolean {
  if (!offer) return false;
  if (offer.scope === 'all') return true;
  return Boolean(categoryId && offer.categoryIds.includes(categoryId));
}

/**
 * A categories-scoped sale gets the "Categories in the sale" shortcut rail.
 * An all-shop sale covers the whole catalogue, so listing every category there
 * would be redundant; the coupon's "All items" scope line is enough.
 */
export function offerIsCategoryScoped(
  offer: ShopOffer | null | undefined,
): offer is ShopOffer & { scope: 'categories' } {
  return Boolean(offer && offer.scope === 'categories');
}

/** Pick one of the six labels by the category's place in the directory. */
export function comboLabelAt(index: number): ComboLabelVariant {
  const position = Number.isInteger(index) && index >= 0 ? index : 0;
  return comboLabelVariants[position % comboLabelVariants.length]!;
}

function hexToHsl(value: string): { h: number; s: number; l: number } | null {
  const match = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/iu.exec(value.trim());
  if (!match) return null;
  const red = Number.parseInt(match[1]!, 16) / 255;
  const green = Number.parseInt(match[2]!, 16) / 255;
  const blue = Number.parseInt(match[3]!, 16) / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const lightness = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return { h: 0, s: 0, l: lightness };
  const saturation = delta / (1 - Math.abs(2 * lightness - 1));
  let hue: number;
  if (max === red) hue = ((green - blue) / delta) % 6;
  else if (max === green) hue = (blue - red) / delta + 2;
  else hue = (red - green) / delta + 4;
  return { h: (hue * 60 + 360) % 360, s: saturation, l: lightness };
}

function hslToHex(hue: number, saturation: number, lightness: number): string {
  const h = ((hue % 360) + 360) % 360;
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const x = chroma * (1 - Math.abs(((h / 60) % 2) - 1));
  let red = 0;
  let green = 0;
  let blue = 0;
  if (h < 60) {
    red = chroma;
    green = x;
  } else if (h < 120) {
    red = x;
    green = chroma;
  } else if (h < 180) {
    green = chroma;
    blue = x;
  } else if (h < 240) {
    green = x;
    blue = chroma;
  } else if (h < 300) {
    red = x;
    blue = chroma;
  } else {
    red = chroma;
    blue = x;
  }
  const offset = lightness - chroma / 2;
  const channel = (value: number) =>
    Math.round(Math.min(1, Math.max(0, value + offset)) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(red)}${channel(green)}${channel(blue)}`;
}

/**
 * Retint the Combo Offer sticker pack from the shop's own brand and palette.
 * The artwork needs two heading colours plus an ink and paper pair to keep its
 * layout readable, so the hues come from the shop while lightness is clamped
 * to a legible range instead of copying a sensitive brand color verbatim.
 */
export function saleLabelTheme(
  primary: string,
  palette?: DesignPalette,
  customColors?: Pick<DesignColorSet, 'surface' | 'accent'> | null,
): Record<string, string> {
  const brand = hexToHsl(primary) ?? { h: 160, s: 0.36, l: 0.23 };
  const accent = hexToHsl(
    customColors?.accent ??
      (palette ? paletteTokens[palette].accent : '#ffc21a'),
  ) ?? { h: 42, s: 0.95, l: 0.56 };
  const surface =
    customColors?.surface ??
    (palette ? paletteTokens[palette].surface : '#ffffff');
  const boost = (value: number, floor: number) =>
    value < 0.08 ? value : Math.max(value, Math.min(0.95, floor));
  return {
    '--combo-accent': hslToHex(brand.h, boost(brand.s, 0.55), 0.32),
    '--combo-highlight': hslToHex(accent.h, boost(accent.s, 0.6), 0.64),
    // A nearly black ink with a hint of the brand hue; this keeps white text
    // readable on every palette, including the dark "night" preset.
    '--combo-ink': hslToHex(brand.h, brand.s < 0.08 ? 0 : 0.28, 0.1),
    // Light palettes re-use their warm paper tone; dark ones keep pure white.
    '--combo-paper': contrastColor(surface) === '#17231e' ? surface : '#ffffff',
  };
}

/** The coupon's big title: the owner's line, or the designed default. */
export function offerHeadline(offer: ShopOffer): string {
  return offer.title || 'Discount coupon';
}

/**
 * The word each banner design prints in its big headline slot. The owner's
 * custom title wins; without one, each template keeps its own reference copy
 * instead of showing the ticket's generic "Discount coupon" everywhere.
 */
export function offerDesignTitle(
  offer: ShopOffer,
  design: OfferDesign,
  restaurant: boolean,
): string {
  if (offer.title) return offer.title;
  if (design === 'shopping') return 'Coupon';
  if (design === 'seal') return restaurant ? 'Food & drink' : 'Shop & save';
  return offerHeadline(offer);
}

/**
 * The small line under the headline. A shop with a cart says the discount is
 * applied there; a shop without one asks the shopper to mention it, because
 * nothing can be deducted automatically.
 */
export function offerNote(offer: ShopOffer, cartEnabled: boolean): string {
  if (offer.note) return offer.note;
  return cartEnabled
    ? 'The discount is applied automatically in your cart.'
    : 'Mention this sale when you place your order.';
}

/** "July 24th" for the coupon's validity line, or '' for an open-ended sale. */
export function offerValidUntil(offer: ShopOffer): string {
  if (!offer.endsAt) return '';
  const [year, month, day] = offer.endsAt.split('-').map(Number);
  if (!year || !month || !day) return '';
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return '';
  const monthName = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    timeZone: 'UTC',
  }).format(date);
  const suffix =
    day % 100 >= 11 && day % 100 <= 13
      ? 'th'
      : (({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[day % 10] ??
        'th');
  return `${monthName} ${day}${suffix}`;
}

/** "All items" or "Selected categories" for the coupon's scope line. */
export function offerScopeLabel(offer: ShopOffer): string {
  return offer.scope === 'categories' ? 'Selected categories' : 'All items';
}

export function designPreset(id: DesignTemplate): DesignPreset {
  return designPresets.find((preset) => preset.id === id) ?? designPresets[0]!;
}

/**
 * Apply a starting point while keeping the owner's per-section overrides,
 * visibility choices and brand colour.
 */
export function designWithPreset(
  id: DesignTemplate,
  current?: StoreDesign,
): StoreDesign {
  const preset = designPreset(id);
  return {
    template: preset.id,
    palette: preset.palette,
    customColors: null,
    typography: preset.typography,
    shape: preset.shape,
    density: preset.density,
    hero: preset.hero,
    coverShape: current?.coverShape ?? defaultDesign.coverShape,
    postsLayout: preset.postsLayout,
    catalogLayout: preset.catalogLayout,
    accentLayout: preset.accentLayout,
    thirdLayout: preset.thirdLayout,
    rhythm: preset.rhythm,
    categoryLayouts: current?.categoryLayouts ?? [],
    // The category directory is part of the owner's own setup (the image links
    // belong to the categories), so trying a template never throws it away.
    categoryIndexStyle:
      current?.categoryIndexStyle ?? defaultDesign.categoryIndexStyle,
    showCategoryImages:
      current?.showCategoryImages ?? defaultDesign.showCategoryImages,
    showCategoryAction:
      current?.showCategoryAction ?? defaultDesign.showCategoryAction,
    splitCategoryTitle:
      current?.splitCategoryTitle ?? defaultDesign.splitCategoryTitle,
    // An offer is a campaign, not a look: trying a template never turns it off.
    offerEnabled: current?.offerEnabled ?? defaultDesign.offerEnabled,
    offerPercent: current?.offerPercent ?? defaultDesign.offerPercent,
    offerTitle: current?.offerTitle ?? defaultDesign.offerTitle,
    offerNote: current?.offerNote ?? defaultDesign.offerNote,
    offerScope: current?.offerScope ?? defaultDesign.offerScope,
    offerCategoryIds:
      current?.offerCategoryIds ?? defaultDesign.offerCategoryIds,
    offerEndsAt: current?.offerEndsAt ?? defaultDesign.offerEndsAt,
    offerDesign: current?.offerDesign ?? defaultDesign.offerDesign,
    showProductImages: current?.showProductImages ?? true,
    showProductDescriptions: current?.showProductDescriptions ?? true,
  };
}

/**
 * Resolve one section's layout. An explicit per-category choice always wins;
 * in custom mode a section the owner has not chosen yet uses layout 1. Other
 * rhythms decide by position: one layout everywhere, or a repeating pair/triple.
 */
export function resolveCategoryLayout(
  design: StoreDesign,
  index: number,
  categoryId?: string | null,
): CatalogLayout {
  const position = Number.isInteger(index) && index >= 0 ? index : 0;
  if (categoryId) {
    const override = design.categoryLayouts.find(
      (entry) => entry.categoryId === categoryId,
    );
    if (override) return override.layout;
  }
  if (design.rhythm === 'custom') return design.catalogLayout;
  if (design.rhythm === 'repeat2')
    return position % 2 === 1 ? design.accentLayout : design.catalogLayout;
  if (design.rhythm === 'repeat3') {
    const sequence = [
      design.catalogLayout,
      design.accentLayout,
      design.thirdLayout,
    ];
    return sequence[position % 3] ?? design.catalogLayout;
  }
  return design.catalogLayout;
}

export function rhythmSummary(design: StoreDesign): string {
  const first = catalogLayoutInfo[design.catalogLayout].label;
  const second = catalogLayoutInfo[design.accentLayout].label;
  const third = catalogLayoutInfo[design.thirdLayout].label;
  if (design.rhythm === 'custom') {
    const count = design.categoryLayouts.length;
    if (count === 0) return `${first} until you give a section its own layout`;
    if (count === 1) return '1 section has its own layout';
    return `${count} sections have their own layout`;
  }
  if (design.rhythm === 'repeat2') return `${first} → ${second}, repeating`;
  if (design.rhythm === 'repeat3')
    return `${first} → ${second} → ${third}, repeating`;
  return `${first} in every section`;
}

/** CSS custom properties consumed by the storefront stylesheets. */
export function designTheme(design: StoreDesign): Record<string, string> {
  const colors = designColors(design);
  const type = typographyTokens[design.typography];
  const shape = shapeTokens[design.shape];
  const density = densityTokens[design.density];
  return {
    '--brand-surface': colors.surface,
    '--brand-ink': colors.ink,
    '--brand-secondary': colors.accent,
    '--shop-font-display': type.display,
    '--shop-font-body': type.body,
    '--shop-display-weight': type.weight,
    '--shop-display-spacing': type.spacing,
    '--shop-radius': shape.radius,
    '--shop-tile-radius': shape.tile,
    '--shop-control-radius': shape.control,
    '--shop-section-gap': density.gap,
    '--shop-card-pad': density.pad,
  };
}

export function paletteChoices(): {
  key: DesignPalette;
  label: string;
  surface: string;
  ink: string;
  accent: string;
}[] {
  return designPalettes.map((key) => ({
    key,
    label: paletteTokens[key].label,
    surface: paletteTokens[key].surface,
    ink: paletteTokens[key].ink,
    accent: paletteTokens[key].accent,
  }));
}

export function typographyChoices(): {
  key: DesignTypography;
  label: string;
  display: string;
}[] {
  return designTypographies.map((key) => ({
    key,
    label: typographyTokens[key].label,
    display: typographyTokens[key].display,
  }));
}

export function shapeChoices(): {
  key: DesignShape;
  label: string;
  note: string;
  radius: string;
}[] {
  return designShapes.map((key) => ({
    key,
    label: shapeTokens[key].label,
    note: shapeTokens[key].note,
    radius: shapeTokens[key].radius,
  }));
}

export function densityChoices(): {
  key: DesignDensity;
  label: string;
  note: string;
}[] {
  return designDensities.map((key) => ({
    key,
    label: densityTokens[key].label,
    note: densityTokens[key].note,
  }));
}

export const coverShapeInfo: Record<
  CoverShape,
  { label: string; hint: string }
> = {
  none: { label: 'Straight', hint: 'Keep the cover edge straight.' },
  waves: { label: 'Waves', hint: 'Soft waves cut into the cover.' },
  fanOpacity: {
    label: 'Fan opacity',
    hint: 'A translucent fan fades the cover edge.',
  },
  triangle: { label: 'Triangle', hint: 'A centred V cuts into the cover.' },
  tiltOpacity: {
    label: 'Tilt opacity',
    hint: 'A tilted translucent band softens the edge.',
  },
  drops: { label: 'Drops', hint: 'Paint-like drips hang from the cover.' },
  curve: { label: 'Curve', hint: 'A smooth curve bows the cover edge.' },
  wavesBrush: {
    label: 'Waves brush',
    hint: 'A brushed double wave cuts the edge.',
  },
  pyramids: {
    label: 'Pyramids',
    hint: 'Two geometric peaks break the edge.',
  },
  tilt: { label: 'Tilt', hint: 'A straight diagonal cuts the cover.' },
  triangleAsymmetrical: {
    label: 'Triangle asymmetrical',
    hint: 'An off-centre V cuts the cover.',
  },
  wavesPattern: {
    label: 'Waves pattern',
    hint: 'A row of small scallops trims the edge.',
  },
  book: { label: 'Book', hint: 'A soft spine dip opens the cover edge.' },
  clouds: { label: 'Clouds', hint: 'Rounded cloud bumps soften the edge.' },
  zigzag: { label: 'Zigzag', hint: 'A fine sawtooth trims the cover.' },
  mountains: { label: 'Mountains', hint: 'Layered peaks cut into the cover.' },
  curveAsymmetrical: {
    label: 'Curve asymmetrical',
    hint: 'An uneven curve sweeps across the edge.',
  },
};

export function heroChoices(): {
  key: DesignHero;
  label: string;
  hint: string;
}[] {
  return [
    {
      key: 'classic',
      label: 'Classic',
      hint: 'Cover photo with an overlapping logo.',
    },
    { key: 'split', label: 'Split', hint: 'Shorter cover, wider intro.' },
    { key: 'poster', label: 'Poster', hint: 'Name and logo over the cover.' },
    {
      key: 'minimal',
      label: 'Minimal',
      hint: 'A slim strip and quiet header.',
    },
    {
      key: 'immersive',
      label: 'Immersive',
      hint: 'Full-bleed, no frame at all.',
    },
  ];
}

export function coverShapeChoices(): {
  key: CoverShape;
  label: string;
  hint: string;
}[] {
  return coverShapes.map((key) => ({
    key,
    label: coverShapeInfo[key].label,
    hint: coverShapeInfo[key].hint,
  }));
}

/** Small helper so previews and the API can share the brand contrast rule. */
export function onBrandColor(primary: string): string {
  return contrastColor(primary);
}

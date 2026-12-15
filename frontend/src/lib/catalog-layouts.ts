// ---------------------------------------------------------------------------
// Product-section grid catalogue
// ---------------------------------------------------------------------------
// The saved vocabulary of the storefront's product-section grids. This module
// is plain data on purpose: `node --experimental-strip-types` loads it in the
// unit tests, so it must never import React or a component.
//
// It mirrors backend/apps/api/src/modules/stores/dto/store-design.dto.ts.
// Adding or removing a grid is a four-step change:
//   1. add or delete the key below,
//   2. add or delete the same key in the backend DTO,
//   3. add or delete frontend/src/components/catalog/layouts/<key>.tsx,
//   4. register or unregister it in
//      frontend/src/components/catalog/registry.tsx.
// TypeScript refuses to compile a registry that does not cover every key here,
// and refuses a key that has no registry entry.
export const catalogLayouts = [
  'list',
  'cards',
  'compact',
  'menu',
  'gallery',
  'featured',
  'shelves',
  'overlay',
  'tiles',
  'bento',
  'sticker',
  'circles',
  'rail',
  'ribbon',
  'zigzag',
  'index',
  'rows',
  'banner',
  'cover',
  'glass',
  'frame',
  'poster',
  'pop',
  'stacked',
] as const;
export type CatalogLayout = (typeof catalogLayouts)[number];

/** The shop a grid suits best. Drives the studio's MENU / E-COMMERCE / BOTH tabs. */
export const catalogLayoutGroups = ['menu', 'ecommerce', 'both'] as const;
export type CatalogLayoutGroup = (typeof catalogLayoutGroups)[number];

export const catalogLayoutGroupInfo: Record<
  CatalogLayoutGroup,
  { label: string; hint: string }
> = {
  menu: {
    label: 'MENU',
    hint: 'Price lists and menu grids for dishes and sections.',
  },
  ecommerce: {
    label: 'E-COMMERCE',
    hint: 'Product grids for cards, collections and drops.',
  },
  both: {
    label: 'BOTH',
    hint: 'Flexible grids that work for either kind of shop.',
  },
};

/**
 * The one category each product-section grid is listed under in the studio.
 * Every grid keeps a single home so the studio shows a stable order.
 */
export const catalogLayoutGroupOf: Record<CatalogLayout, CatalogLayoutGroup> = {
  list: 'both',
  cards: 'ecommerce',
  compact: 'menu',
  menu: 'menu',
  gallery: 'ecommerce',
  featured: 'ecommerce',
  shelves: 'ecommerce',
  overlay: 'ecommerce',
  tiles: 'ecommerce',
  bento: 'ecommerce',
  sticker: 'ecommerce',
  circles: 'both',
  rail: 'ecommerce',
  ribbon: 'ecommerce',
  zigzag: 'both',
  index: 'menu',
  rows: 'menu',
  banner: 'ecommerce',
  cover: 'ecommerce',
  glass: 'ecommerce',
  frame: 'ecommerce',
  poster: 'ecommerce',
  pop: 'ecommerce',
  stacked: 'ecommerce',
};

export interface CatalogLayoutInfo {
  label: string;
  hint: string;
  /**
   * The picture shape a product photo is cropped to in this grid, as one or
   * more familiar ratio labels ("3:4", "1:1 · 4:5"). `null` means the grid
   * prints no photos at all, so there is no picture to prepare.
   *
   * It mirrors the CSS in components/catalog: a layout with mixed frames lists
   * every ratio it uses so an owner uploading one photo knows what will crop.
   */
  ratio: string | null;
}

export const catalogLayoutInfo: Record<CatalogLayout, CatalogLayoutInfo> = {
  list: {
    label: 'Classic rows',
    hint: 'Photo, name, description, price.',
    ratio: '1:1',
  },
  cards: {
    label: 'Square grid',
    hint: '1:1 card boxes, name and price inside the box.',
    ratio: '1:1',
  },
  compact: {
    label: 'Price list',
    hint: 'Fast to scan, no photos.',
    ratio: null,
  },
  menu: {
    label: 'Menu',
    hint: 'Dotted prices, editorial feel.',
    ratio: null,
  },
  gallery: {
    label: 'Portrait grid',
    hint: '3:4 card boxes, copy inside the box.',
    ratio: '3:4',
  },
  featured: {
    label: 'Wide feature',
    hint: '4:3 landscape card boxes, two per row.',
    ratio: '4:3',
  },
  shelves: {
    label: 'Sideways rail',
    hint: 'Card boxes that scroll left to right.',
    ratio: '1:1 · 3:4',
  },
  overlay: {
    label: 'Photo overlay',
    hint: 'Full 4:3 photos with a glass name and price.',
    ratio: '4:3',
  },
  tiles: {
    label: 'Photo tiles',
    hint: '4:3 photos with a quiet caption below.',
    ratio: '4:3',
  },
  bento: {
    label: 'Bento',
    hint: '4:3 photos in a mixed grid with one wide tile.',
    ratio: '4:3 · 2:1',
  },
  sticker: {
    label: 'Sticker',
    hint: 'A caption card overlapping each 4:3 photo.',
    ratio: '4:3',
  },
  circles: {
    label: 'Circles',
    hint: 'Round photos with the name underneath.',
    ratio: '1:1',
  },
  rail: {
    label: 'Photo rail',
    hint: 'A 4:3 strip that snaps sideways.',
    ratio: '4:3',
  },
  ribbon: {
    label: 'Ribbon',
    hint: 'A 4:3 strip that drifts on its own.',
    ratio: '4:3',
  },
  zigzag: {
    label: 'Zigzag',
    hint: 'Photo and text rows that alternate sides.',
    ratio: '4:3 · 16:9',
  },
  index: {
    label: 'Numbered',
    hint: 'An editorial list with big index numbers.',
    ratio: '4:3',
  },
  rows: {
    label: 'Photo menu',
    hint: 'Thin rows with a small 4:3 photo and dotted prices.',
    ratio: '4:3',
  },
  banner: {
    label: 'Banner card',
    hint: 'A wide cover with a floating tile, scrolled sideways.',
    ratio: '1:1',
  },
  cover: {
    label: 'Cover card',
    hint: 'The same card without the floating tile.',
    ratio: '1:1',
  },
  glass: {
    label: 'Glass card',
    hint: 'A glowing glass card with a full-width add-to-cart.',
    ratio: '1:1',
  },
  frame: {
    label: 'Frame card',
    hint: 'A brand-coloured frame with a light photo window and a square buy button.',
    ratio: '1:1',
  },
  poster: {
    label: 'Poster card',
    hint: 'A tall full-bleed photo with the copy and a full-width buy bar.',
    ratio: '3:4',
  },
  pop: {
    label: 'Color pop',
    hint: 'Bright colour cards with a pale photo window and a dark pill button.',
    ratio: '1:1',
  },
  stacked: {
    label: 'Glow design',
    hint: 'A white photo card with your shop colour glowing through the photo.',
    ratio: '1:1',
  },
};

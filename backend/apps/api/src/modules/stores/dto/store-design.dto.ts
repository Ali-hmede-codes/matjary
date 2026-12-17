import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Matches,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  SHOP_OFFER_CATEGORY_LIMIT,
  SHOP_OFFER_MAX_PERCENT,
  SHOP_OFFER_MIN_PERCENT,
  SHOP_OFFER_NOTE_MAX_LENGTH,
  SHOP_OFFER_TITLE_MAX_LENGTH,
  type DesignCategoryLayout,
  type DesignSettings,
} from '@app/database';

// Keep these lists in sync with frontend/src/lib/design.ts. They are the only
// keys the storefront knows how to render, so anything else is rejected at the
// API boundary instead of being saved and silently ignored later.
export const DESIGN_TEMPLATE_KEYS = [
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

export const DESIGN_PALETTE_KEYS = [
  'ivory',
  'sand',
  'blush',
  'sage',
  'ocean',
  'clay',
  'mono',
  'night',
] as const;

export const DESIGN_TYPOGRAPHY_KEYS = [
  'modern',
  'editorial',
  'warm',
  'display',
  'mono',
] as const;

export const DESIGN_SHAPE_KEYS = ['soft', 'round', 'pill', 'sharp'] as const;

export const DESIGN_DENSITY_KEYS = ['airy', 'balanced', 'compact'] as const;

export const DESIGN_HERO_KEYS = [
  'classic',
  'split',
  'poster',
  'minimal',
  'immersive',
] as const;

export const DESIGN_COVER_SHAPE_KEYS = [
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

export const DESIGN_POST_LAYOUT_KEYS = [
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

export const DESIGN_CATALOG_LAYOUT_KEYS = [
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

// Menu sections repeat one layout, a pair, or a triple, or the owner picks a
// layout for each section (`custom`). The studio keeps those four choices.
export const DESIGN_RHYTHM_KEYS = [
  'same',
  'repeat2',
  'repeat3',
  'custom',
] as const;

// How the shop's category directory looks. `chips` preserves the classic
// storefront (no cards), the rest render the photo cards from the design.
export const DESIGN_CATEGORY_INDEX_STYLE_KEYS = [
  'chips',
  'poster',
  'split',
  'tinted',
  'compact',
  'banner',
] as const;

// Sale coupon artworks. Keep aligned with frontend/src/lib/design.ts; the
// selected key only changes the storefront artwork, never the discount.
export const DESIGN_OFFER_DESIGN_KEYS = ['ticket', 'shopping', 'seal'] as const;

const DESIGN_COLOR_PATTERN = /^#[0-9a-f]{6}$/iu;

// A custom color is a full six-digit hex value so the storefront can use it
// directly as a CSS custom property. Partial sets keep the palette for the
// slots the owner did not override.
export class DesignColorsDto {
  @IsOptional()
  @IsString()
  @Matches(DESIGN_COLOR_PATTERN)
  surface?: string;

  @IsOptional()
  @IsString()
  @Matches(DESIGN_COLOR_PATTERN)
  ink?: string;

  @IsOptional()
  @IsString()
  @Matches(DESIGN_COLOR_PATTERN)
  accent?: string;
}

export class DesignCategoryLayoutDto implements DesignCategoryLayout {
  @IsUUID()
  categoryId!: string;

  @IsIn(DESIGN_CATALOG_LAYOUT_KEYS)
  layout!: string;
}

export class StoreDesignSettingsDto implements DesignSettings {
  @IsOptional()
  @IsIn(DESIGN_TEMPLATE_KEYS)
  template?: string;

  @IsOptional()
  @IsIn(DESIGN_PALETTE_KEYS)
  palette?: string;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => DesignColorsDto)
  customColors?: DesignColorsDto | null;

  @IsOptional()
  @IsIn(DESIGN_TYPOGRAPHY_KEYS)
  typography?: string;

  @IsOptional()
  @IsIn(DESIGN_SHAPE_KEYS)
  shape?: string;

  @IsOptional()
  @IsIn(DESIGN_DENSITY_KEYS)
  density?: string;

  @IsOptional()
  @IsIn(DESIGN_HERO_KEYS)
  hero?: string;

  @IsOptional()
  @IsIn(DESIGN_COVER_SHAPE_KEYS)
  coverShape?: string;

  @IsOptional()
  @IsIn(DESIGN_POST_LAYOUT_KEYS)
  postsLayout?: string;

  @IsOptional()
  @IsIn(DESIGN_CATALOG_LAYOUT_KEYS)
  catalogLayout?: string;

  // Second and third styles in the repeating rhythm.
  @IsOptional()
  @IsIn(DESIGN_CATALOG_LAYOUT_KEYS)
  accentLayout?: string;

  @IsOptional()
  @IsIn(DESIGN_CATALOG_LAYOUT_KEYS)
  thirdLayout?: string;

  @IsOptional()
  @IsIn(DESIGN_RHYTHM_KEYS)
  rhythm?: string;

  @IsOptional()
  @IsIn(DESIGN_CATEGORY_INDEX_STYLE_KEYS)
  categoryIndexStyle?: string;

  @IsOptional()
  @IsBoolean()
  showCategoryImages?: boolean;

  @IsOptional()
  @IsBoolean()
  showCategoryAction?: boolean;

  @IsOptional()
  @IsBoolean()
  splitCategoryTitle?: boolean;

  // Shop-wide promotion. The percentage is applied to cart totals when the
  // shop has a cart, so the bound is what a shopper can actually pay.
  @IsOptional()
  @IsBoolean()
  offerEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(SHOP_OFFER_MIN_PERCENT)
  @Max(SHOP_OFFER_MAX_PERCENT)
  offerPercent?: number;

  @IsOptional()
  @IsString()
  @MaxLength(SHOP_OFFER_TITLE_MAX_LENGTH)
  offerTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(SHOP_OFFER_NOTE_MAX_LENGTH)
  offerNote?: string;

  @IsOptional()
  @IsIn(['all', 'categories'])
  offerScope?: 'all' | 'categories';

  // The service also checks that these are the owner's live categories and
  // drops unknown/duplicate ids before saving.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(SHOP_OFFER_CATEGORY_LIMIT)
  @IsString({ each: true })
  @MaxLength(64, { each: true })
  offerCategoryIds?: string[];

  // Calendar day (YYYY-MM-DD); the studio omits an empty date rather than
  // sending an empty string.
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/u)
  offerEndsAt?: string;

  @IsOptional()
  @IsIn(DESIGN_OFFER_DESIGN_KEYS)
  offerDesign?: string;

  // Sparse per-section overrides. Bounded so one owner cannot store an
  // unbounded JSON document in the store row.
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @ValidateNested({ each: true })
  @Type(() => DesignCategoryLayoutDto)
  categoryLayouts?: DesignCategoryLayoutDto[];

  @IsOptional()
  @IsBoolean()
  showProductImages?: boolean;

  @IsOptional()
  @IsBoolean()
  showProductDescriptions?: boolean;
}

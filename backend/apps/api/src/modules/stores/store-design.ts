import {
  SHOP_OFFER_CATEGORY_LIMIT,
  SHOP_OFFER_MAX_PERCENT,
  SHOP_OFFER_MIN_PERCENT,
  SHOP_OFFER_NOTE_MAX_LENGTH,
  SHOP_OFFER_TITLE_MAX_LENGTH,
  validOfferEndsAt,
  type DesignSettings,
} from '@app/database';

/**
 * Upper bound for per-section layout overrides. The studio only shows the
 * owner's live categories, so a longer list can only be stale or forged.
 */
export const DESIGN_CATEGORY_LAYOUT_LIMIT = 200;

const STRING_KEYS = [
  'template',
  'palette',
  'typography',
  'shape',
  'density',
  'hero',
  'coverShape',
  'postsLayout',
  'catalogLayout',
  'accentLayout',
  'thirdLayout',
  'rhythm',
  'categoryIndexStyle',
  'offerDesign',
] as const;

const BOOLEAN_KEYS = [
  'showProductImages',
  'showProductDescriptions',
  'showCategoryImages',
  'showCategoryAction',
  'splitCategoryTitle',
  'offerEnabled',
] as const;

// The offer's copy carries more than the 40-character studio keys. Each text
// is trimmed and bounded before it reaches the JSON column.
const OFFER_TEXT_KEYS = [
  ['offerTitle', SHOP_OFFER_TITLE_MAX_LENGTH],
  ['offerNote', SHOP_OFFER_NOTE_MAX_LENGTH],
] as const;

const CUSTOM_COLOR_KEYS = ['surface', 'ink', 'accent'] as const;
const COLOR_PATTERN = /^#[0-9a-f]{6}$/iu;

/**
 * Copy only the studio fields the storefront understands and drop overrides
 * that point at a category outside this store. The DTO already rejects unknown
 * keys; this second pass keeps the JSON column small, deterministic, and safe
 * against a category deleted between validation and save.
 */
export function storedDesignSettings(
  settings: DesignSettings | null | undefined,
  categoryIds: Iterable<string> | null,
): DesignSettings | null {
  if (!settings) return null;
  const result: DesignSettings = {};
  for (const key of STRING_KEYS) {
    const value = settings[key];
    if (typeof value === 'string' && value.length > 0 && value.length <= 40)
      result[key] = value;
  }
  for (const key of BOOLEAN_KEYS) {
    const value = settings[key];
    if (typeof value === 'boolean') result[key] = value;
  }
  if (
    settings.customColors &&
    typeof settings.customColors === 'object' &&
    !Array.isArray(settings.customColors)
  ) {
    const colors: NonNullable<DesignSettings['customColors']> = {};
    for (const key of CUSTOM_COLOR_KEYS) {
      const value = settings.customColors[key];
      if (typeof value === 'string' && COLOR_PATTERN.test(value))
        colors[key] = value.toLowerCase();
    }
    if (Object.keys(colors).length) result.customColors = colors;
  }
  // The offer percentage is a number, and the headline/note carry more copy
  // than the 40-character code keys above. Keep them inside the same "small,
  // deterministic JSON" rule before the row is written.
  const offerPercent = settings.offerPercent;
  if (
    typeof offerPercent === 'number' &&
    Number.isInteger(offerPercent) &&
    offerPercent >= SHOP_OFFER_MIN_PERCENT &&
    offerPercent <= SHOP_OFFER_MAX_PERCENT
  ) {
    result.offerPercent = offerPercent;
  }
  for (const [key, limit] of OFFER_TEXT_KEYS) {
    const value = settings[key];
    if (typeof value !== 'string') continue;
    const trimmed = value.trim();
    if (trimmed && trimmed.length <= limit) result[key] = trimmed;
  }
  if (settings.offerScope === 'all' || settings.offerScope === 'categories')
    result.offerScope = settings.offerScope;
  if (Array.isArray(settings.offerCategoryIds)) {
    const allowed = categoryIds ? new Set(categoryIds) : null;
    const seen = new Set<string>();
    const ids: string[] = [];
    for (const value of settings.offerCategoryIds) {
      if (typeof value !== 'string') continue;
      const id = value.trim();
      if (!id || seen.has(id) || (allowed && !allowed.has(id))) continue;
      seen.add(id);
      ids.push(id);
      if (ids.length >= SHOP_OFFER_CATEGORY_LIMIT) break;
    }
    if (ids.length) result.offerCategoryIds = ids;
  }
  const offerEndsAt = validOfferEndsAt(settings.offerEndsAt);
  if (offerEndsAt) result.offerEndsAt = offerEndsAt;
  if (
    Array.isArray(settings.categoryLayouts) &&
    settings.categoryLayouts.length
  ) {
    const allowed = categoryIds ? new Set(categoryIds) : null;
    const seen = new Set<string>();
    const layouts = [];
    for (const entry of settings.categoryLayouts) {
      const categoryId = entry?.categoryId;
      const layout = entry?.layout;
      if (typeof categoryId !== 'string' || typeof layout !== 'string')
        continue;
      if (allowed && !allowed.has(categoryId)) continue;
      if (seen.has(categoryId)) continue;
      seen.add(categoryId);
      layouts.push({ categoryId, layout });
      if (layouts.length >= DESIGN_CATEGORY_LAYOUT_LIMIT) break;
    }
    if (layouts.length) result.categoryLayouts = layouts;
  }
  return result;
}

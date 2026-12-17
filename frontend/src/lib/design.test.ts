import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  catalogLayoutGroupInfo,
  catalogLayoutGroupOf,
  catalogLayoutGroups,
  catalogLayoutInfo,
  catalogLayouts,
  categoryIndexStyleInfo,
  categoryIndexStyles,
  comboLabelAt,
  comboLabelVariants,
  coverShapeInfo,
  coverShapes,
  defaultDesign,
  designColors,
  designPresets,
  designRhythms,
  designTheme,
  designWithPreset,
  hasSavedDesign,
  normalizeDesign,
  normalizeHexColor,
  offerDesignInfo,
  offerDesigns,
  offerDesignTitle,
  offerHeadline,
  offerCoversCategory,
  offerIsCategoryScoped,
  offerNote,
  offerScopeLabel,
  offerValidUntil,
  postLayoutInfo,
  postLayouts,
  resolveCategoryLayout,
  rhythmInfo,
  rhythmSummary,
  shopOffer,
  shopOfferDefaultPercent,
  shopOfferMaxPercent,
  shopOfferNoteLimit,
  shopOfferTitleLimit,
  saleLabelTheme,
} from './design.ts';

const categoryA = '0b8f4bd8-8dd6-4df1-9a52-6c7c64f5f2a4';
const categoryB = '5f0b2b45-92ba-4a1d-8b2d-9a3f1c7d6e10';

test('every preset is a complete, distinct system', () => {
  assert.ok(designPresets.length >= 10, 'shop owners should have real choice');
  assert.equal(
    new Set(designPresets.map((p) => p.id)).size,
    designPresets.length,
  );
  assert.equal(
    new Set(designPresets.map((p) => p.name)).size,
    designPresets.length,
  );
  for (const preset of designPresets) {
    const design = designWithPreset(preset.id);
    assert.equal(design.template, preset.id);
    assert.ok(catalogLayoutInfo[design.catalogLayout]);
    assert.ok(catalogLayoutInfo[design.accentLayout]);
    assert.ok(catalogLayoutInfo[design.thirdLayout]);
    assert.notEqual(design.postsLayout, undefined);
    assert.ok(preset.tagline.length > 0);
  }
});

test('custom colors override the palette and normalize safely', () => {
  assert.equal(defaultDesign.customColors, null);
  const design = normalizeDesign({
    palette: 'sand',
    customColors: { surface: '#FFF', ink: '#112233', accent: 'oops' },
  });
  assert.deepEqual(design.customColors, {
    surface: '#ffffff',
    ink: '#112233',
    accent: '#9c6b3f',
  });
  assert.deepEqual(designColors(design), design.customColors);
  const theme = designTheme(design);
  assert.equal(theme['--brand-surface'], '#ffffff');
  assert.equal(theme['--brand-ink'], '#112233');
  assert.equal(theme['--brand-secondary'], '#9c6b3f');
  assert.equal(normalizeHexColor('#abc'), '#aabbcc');
  assert.equal(normalizeHexColor('254e40'), '#254e40');
  assert.equal(normalizeHexColor('red'), null);
  assert.equal(normalizeHexColor(null), null);
  assert.equal(
    normalizeDesign({ customColors: { surface: 'nope' } }).customColors,
    null,
  );
  assert.equal(normalizeDesign({ customColors: null }).customColors, null);
  assert.equal(hasSavedDesign({ customColors: { surface: '#ffffff' } }), true);
  assert.equal(
    designWithPreset(
      'bloom',
      normalizeDesign({ customColors: { surface: '#ffffff' } }),
    ).customColors,
    null,
    'a preset starts with its own colors',
  );
});

test('custom colors also retint the sale labels', () => {
  const stock = saleLabelTheme('#254e40', 'ivory');
  const custom = saleLabelTheme('#254e40', 'ivory', {
    surface: '#ff0000',
    accent: '#00ff00',
  });
  assert.notEqual(custom['--combo-highlight'], stock['--combo-highlight']);
  assert.notEqual(custom['--combo-paper'], stock['--combo-paper']);
});

test('post layouts include the rows, modular and mosaic grids only', () => {
  for (const layout of ['rows', 'modular', 'mosaic'] as const) {
    assert.ok(postLayouts.includes(layout), layout);
    assert.ok(postLayoutInfo[layout].hint.length > 0, layout);
  }
  assert.equal(
    (postLayouts as readonly string[]).includes('columns'),
    false,
    'columns are not a post wall grid',
  );
});

test('every product section layout has one menu, e-commerce or both group', () => {
  for (const layout of catalogLayouts) {
    assert.ok(
      catalogLayoutGroups.includes(catalogLayoutGroupOf[layout]),
      `${layout} is grouped`,
    );
  }
  for (const group of catalogLayoutGroups) {
    assert.ok(
      catalogLayouts.some((layout) => catalogLayoutGroupOf[layout] === group),
      `${group} has layouts`,
    );
    assert.ok(catalogLayoutGroupInfo[group].label.length > 0, group);
  }
  assert.equal(catalogLayoutGroupOf.menu, 'menu');
  assert.equal(catalogLayoutGroupOf.cards, 'ecommerce');
  assert.equal(catalogLayoutGroupOf.list, 'both');
});

test('cover styles cover the reference set without split', () => {
  assert.equal(normalizeDesign(null).coverShape, 'none');
  assert.equal(normalizeDesign({ coverShape: 'waves' }).coverShape, 'waves');
  assert.equal(normalizeDesign({ coverShape: 'split' }).coverShape, 'none');
  assert.equal(normalizeDesign({ coverShape: 'nope' }).coverShape, 'none');
  assert.equal(coverShapes.length, 17);
  assert.ok(coverShapes.includes('waves'));
  assert.ok(coverShapes.includes('mountains'));
  assert.equal((coverShapes as readonly string[]).includes('split'), false);
  for (const shape of coverShapes)
    assert.ok(coverShapeInfo[shape].label.length > 0, shape);
  const current = normalizeDesign({ coverShape: 'mountains' });
  assert.equal(designWithPreset('bloom', current).coverShape, 'mountains');
});

test('legacy-only rows keep the classic storefront', () => {
  assert.equal(hasSavedDesign(null), false);
  assert.equal(hasSavedDesign({}), false);
  assert.equal(
    hasSavedDesign({
      primaryColor: '#123456',
      showProductImages: false,
      customCss: 'x',
    }),
    false,
  );
  assert.equal(hasSavedDesign({ postsLayout: 'grid' }), true);
  assert.equal(hasSavedDesign({ coverShape: 'waves' }), true);
  assert.equal(hasSavedDesign({ categoryLayouts: [] }), true);
});

test('malformed saved designs fall back key by key', () => {
  const fallback = normalizeDesign(null);
  assert.deepEqual(fallback, defaultDesign);
  const design = normalizeDesign({
    template: 'unknown-template',
    palette: 'neon',
    typography: 42 as unknown as string,
    shape: 'sharp',
    density: 'giant',
    hero: 'classic',
    postsLayout: 'carousel',
    catalogLayout: 'gallery',
    accentLayout: 'nope',
    rhythm: 'every9',
    showProductImages: false,
    showProductDescriptions: null,
  });
  assert.equal(design.template, defaultDesign.template);
  assert.equal(design.palette, defaultDesign.palette);
  assert.equal(design.typography, defaultDesign.typography);
  assert.equal(design.shape, 'sharp');
  assert.equal(design.density, defaultDesign.density);
  assert.equal(design.postsLayout, defaultDesign.postsLayout);
  assert.equal(design.catalogLayout, 'gallery');
  assert.equal(design.accentLayout, defaultDesign.accentLayout);
  assert.equal(design.rhythm, defaultDesign.rhythm);
  assert.equal(design.showProductImages, false);
  assert.equal(design.showProductDescriptions, true);
});

test('per-section overrides accept only live, unique category ids', () => {
  const design = normalizeDesign({
    categoryLayouts: [
      { categoryId: categoryA, layout: 'menu' },
      { categoryId: categoryA, layout: 'gallery' },
      { categoryId: categoryB, layout: 'not-a-layout' },
      { categoryId: 'menu-1', layout: 'cards' },
      { layout: 'cards' },
      { categoryId: categoryB, layout: 'shelves' },
    ],
  });
  assert.deepEqual(design.categoryLayouts, [
    { categoryId: categoryA, layout: 'menu' },
    { categoryId: categoryB, layout: 'list' },
  ]);
});

test('repeat 3 rotates through the three chosen layouts', () => {
  const design = normalizeDesign({
    catalogLayout: 'menu',
    accentLayout: 'cards',
    thirdLayout: 'gallery',
    rhythm: 'repeat3',
  });
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5, 6, 7, 8].map((index) =>
      resolveCategoryLayout(design, index),
    ),
    [
      'menu',
      'cards',
      'gallery',
      'menu',
      'cards',
      'gallery',
      'menu',
      'cards',
      'gallery',
    ],
  );
  assert.equal(
    rhythmSummary(design),
    'Menu → Square grid → Portrait grid, repeating',
  );
});

test('repeat 2 alternates the two chosen layouts', () => {
  const design = normalizeDesign({
    catalogLayout: 'list',
    accentLayout: 'gallery',
    rhythm: 'repeat2',
  });
  assert.deepEqual(
    [0, 1, 2, 3].map((index) => resolveCategoryLayout(design, index)),
    ['list', 'gallery', 'list', 'gallery'],
  );
  assert.equal(resolveCategoryLayout(design, Number.NaN), 'list');
  assert.equal(
    rhythmSummary(design),
    'Classic rows → Portrait grid, repeating',
  );
});

test('old rhythm values keep their meaning after the redesign', () => {
  assert.equal(normalizeDesign({ rhythm: 'alternate' }).rhythm, 'repeat2');
  assert.equal(normalizeDesign({ rhythm: 'every2' }).rhythm, 'repeat2');
  assert.equal(normalizeDesign({ rhythm: 'every3' }).rhythm, 'repeat2');
  assert.equal(normalizeDesign({ rhythm: 'uniform' }).rhythm, 'same');
  // The earlier studio already used `custom` for per-section overrides, so a
  // saved row keeps its meaning instead of losing its picks to a fallback.
  assert.equal(normalizeDesign({ rhythm: 'custom' }).rhythm, 'custom');
});

test('custom rhythm gives every section its own layout', () => {
  const design = normalizeDesign({
    catalogLayout: 'list',
    rhythm: 'custom',
    categoryLayouts: [
      { categoryId: categoryA, layout: 'menu' },
      { categoryId: categoryB, layout: 'featured' },
    ],
  });
  assert.equal(design.rhythm, 'custom');
  // A picked section keeps its layout in any position; an unpicked one falls
  // back to layout 1, including the "More items" group that has no category id.
  assert.equal(resolveCategoryLayout(design, 0, categoryA), 'menu');
  assert.equal(resolveCategoryLayout(design, 7, categoryA), 'menu');
  assert.equal(resolveCategoryLayout(design, 1, categoryB), 'featured');
  assert.equal(resolveCategoryLayout(design, 2, 'uncategorized'), 'list');
  assert.equal(resolveCategoryLayout(design, 2), 'list');
  assert.equal(rhythmSummary(design), '2 sections have their own layout');
  assert.equal(
    rhythmSummary(
      normalizeDesign({
        rhythm: 'custom',
        categoryLayouts: [{ categoryId: categoryA, layout: 'cards' }],
      }),
    ),
    '1 section has its own layout',
  );
  assert.equal(
    rhythmSummary(normalizeDesign({ rhythm: 'custom', catalogLayout: 'menu' })),
    'Menu until you give a section its own layout',
  );
});

test('every rhythm has a label, a hint and a distinct choice', () => {
  assert.equal(designRhythms.length, 4);
  assert.ok(designRhythms.includes('custom'));
  for (const rhythm of designRhythms) {
    assert.ok(rhythmInfo[rhythm].label.length > 0, rhythm);
    assert.ok(rhythmInfo[rhythm].hint.length > 0, rhythm);
  }
});

test('an explicit section layout wins over the repeat', () => {
  const design = normalizeDesign({
    catalogLayout: 'menu',
    accentLayout: 'cards',
    thirdLayout: 'gallery',
    rhythm: 'repeat3',
    categoryLayouts: [{ categoryId: categoryB, layout: 'featured' }],
  });
  assert.equal(resolveCategoryLayout(design, 4, categoryB), 'featured');
  assert.equal(resolveCategoryLayout(design, 4, categoryA), 'cards');
  assert.equal(resolveCategoryLayout(design, 4, 'uncategorized'), 'cards');
  assert.equal(resolveCategoryLayout(design, 4), 'cards');
});

test('same rhythm uses layout 1 everywhere, but overrides still win', () => {
  const design = normalizeDesign({
    catalogLayout: 'list',
    accentLayout: 'cards',
    rhythm: 'same',
    categoryLayouts: [{ categoryId: categoryA, layout: 'menu' }],
  });
  assert.equal(resolveCategoryLayout(design, 0, categoryA), 'menu');
  assert.equal(resolveCategoryLayout(design, 1, categoryB), 'list');
  assert.equal(resolveCategoryLayout(design, 5), 'list');
  assert.equal(rhythmSummary(design), 'Classic rows in every section');
});

test('applying a preset keeps the owner’s overrides and visibility choices', () => {
  const current = normalizeDesign({
    categoryLayouts: [{ categoryId: categoryA, layout: 'menu' }],
    categoryIndexStyle: 'banner',
    showCategoryImages: false,
    showCategoryAction: false,
    splitCategoryTitle: false,
    showProductImages: false,
    showProductDescriptions: false,
  });
  const next = designWithPreset('bloom', current);
  assert.equal(next.template, 'bloom');
  assert.equal(next.palette, 'blush');
  assert.equal(next.postsLayout, 'masonry');
  assert.deepEqual(next.categoryLayouts, current.categoryLayouts);
  assert.equal(next.categoryIndexStyle, 'banner');
  assert.equal(next.showCategoryImages, false);
  assert.equal(next.showCategoryAction, false);
  assert.equal(next.splitCategoryTitle, false);
  assert.equal(next.showProductImages, false);
  assert.equal(next.showProductDescriptions, false);
});

test('category directory settings have safe defaults and known styles', () => {
  assert.ok(categoryIndexStyles.length >= 5);
  for (const style of categoryIndexStyles) {
    assert.ok(categoryIndexStyleInfo[style].label.length > 0, style);
    assert.ok(categoryIndexStyleInfo[style].hint.length > 0, style);
  }
  const design = normalizeDesign(null);
  assert.equal(design.categoryIndexStyle, 'chips');
  assert.equal(design.showCategoryImages, true);
  assert.equal(design.showCategoryAction, true);
  assert.equal(design.splitCategoryTitle, true);
  const poster = normalizeDesign({
    categoryIndexStyle: 'poster',
    showCategoryImages: false,
    showCategoryAction: false,
    splitCategoryTitle: false,
  });
  assert.equal(poster.categoryIndexStyle, 'poster');
  assert.equal(poster.showCategoryImages, false);
  assert.equal(poster.showCategoryAction, false);
  assert.equal(poster.splitCategoryTitle, false);
  // A stale or forged row falls back to the classic directory instead of
  // breaking the shop page.
  assert.equal(
    normalizeDesign({ categoryIndexStyle: 'carousel' }).categoryIndexStyle,
    'chips',
  );
  assert.equal(hasSavedDesign({ categoryIndexStyle: 'poster' }), true);
});

test('the shop sale is off by default and normalizes safely', () => {
  const empty = normalizeDesign(null);
  assert.equal(empty.offerEnabled, false);
  assert.equal(empty.offerPercent, shopOfferDefaultPercent);
  assert.equal(empty.offerTitle, '');
  assert.equal(empty.offerNote, '');
  assert.equal(empty.offerScope, 'all');
  assert.deepEqual(empty.offerCategoryIds, []);
  assert.equal(empty.offerEndsAt, '');
  assert.equal(empty.offerDesign, 'ticket');
  assert.equal(shopOffer(empty), null);

  const enabled = normalizeDesign({
    offerEnabled: true,
    offerPercent: 10,
    offerTitle: '  This week only  ',
    offerNote: '  Minus ten percent.  ',
  });
  assert.deepEqual(shopOffer(enabled), {
    percent: 10,
    title: 'This week only',
    note: 'Minus ten percent.',
    scope: 'all',
    categoryIds: [],
    endsAt: null,
  });

  // A missing, fractional, or out-of-range percentage falls back to the
  // default instead of inventing a discount the owner never chose.
  for (const percent of [undefined, 0, 91, 10.5, Number.NaN]) {
    assert.equal(
      normalizeDesign({ offerEnabled: true, offerPercent: percent })
        .offerPercent,
      shopOfferDefaultPercent,
      String(percent),
    );
  }
  assert.equal(
    normalizeDesign({ offerEnabled: true, offerPercent: shopOfferMaxPercent })
      .offerPercent,
    shopOfferMaxPercent,
  );
  assert.equal(
    normalizeDesign({
      offerEnabled: true,
      offerTitle: 'x'.repeat(shopOfferTitleLimit + 20),
      offerNote: 'y'.repeat(shopOfferNoteLimit + 20),
    }).offerTitle.length,
    shopOfferTitleLimit,
  );
  // An offer-only row is still a saved design: it must not be treated as a
  // legacy shop that cannot paint the coupon.
  assert.equal(hasSavedDesign({ offerEnabled: true }), true);
  assert.equal(
    normalizeDesign({ offerDesign: 'shopping' }).offerDesign,
    'shopping',
  );
  assert.equal(
    normalizeDesign({ offerDesign: 'rounded' }).offerDesign,
    'ticket',
  );
  for (const design of offerDesigns) {
    assert.ok(offerDesignInfo[design].label);
    assert.ok(offerDesignInfo[design].hint);
  }
  assert.equal(hasSavedDesign({ offerDesign: 'seal' }), true);
});

test('a shop sale targets categories and can carry an end date', () => {
  const design = normalizeDesign({
    offerEnabled: true,
    offerPercent: 20,
    offerScope: 'categories',
    offerCategoryIds: [categoryA, categoryB, categoryA, 'not-a-category'],
    offerEndsAt: '2026-07-24',
  });
  assert.deepEqual(design.offerCategoryIds, [categoryA, categoryB]);
  const offer = shopOffer(design, new Date('2026-07-24T12:00:00.000Z'));
  assert.ok(offer);
  assert.equal(offer.scope, 'categories');
  assert.deepEqual(offer.categoryIds, [categoryA, categoryB]);
  assert.equal(offer.endsAt, '2026-07-24');
  assert.equal(offerScopeLabel(offer), 'Selected categories');
  assert.equal(offerValidUntil(offer), 'July 24th');
  // The end date is inclusive; the sale is gone the next day.
  assert.equal(shopOffer(design, new Date('2026-07-25T00:00:00.000Z')), null);
  // A categories-scoped sale with no selected categories must never widen
  // into a shop-wide sale.
  assert.equal(
    shopOffer(
      normalizeDesign({
        offerEnabled: true,
        offerPercent: 20,
        offerScope: 'categories',
      }),
    ),
    null,
  );
  const open = normalizeDesign({
    offerEnabled: true,
    offerPercent: 20,
    offerScope: 'all',
  });
  const openOffer = shopOffer(open, new Date('2030-01-01T00:00:00.000Z'));
  assert.equal(openOffer?.scope, 'all');
  assert.equal(openOffer && offerScopeLabel(openOffer), 'All items');
  assert.equal(openOffer && offerValidUntil(openOffer), '');
  assert.equal(normalizeDesign({ offerEndsAt: '2026-02-30' }).offerEndsAt, '');
  // Trying a template never drops the sale's targeting.
  const preset = designWithPreset('bloom', design);
  assert.equal(preset.offerScope, 'categories');
  assert.deepEqual(preset.offerCategoryIds, [categoryA, categoryB]);
  assert.equal(preset.offerEndsAt, '2026-07-24');
  assert.equal(preset.offerDesign, 'ticket');
  const styled = designWithPreset(
    'bloom',
    normalizeDesign({ offerDesign: 'seal' }),
  );
  assert.equal(styled.offerDesign, 'seal');
});

test('coupon designs keep their own fallback headline', () => {
  const untitled = {
    percent: 20,
    title: '',
    note: '',
    scope: 'all' as const,
    categoryIds: [],
    endsAt: null,
  };
  assert.equal(offerDesignTitle(untitled, 'ticket', false), 'Discount coupon');
  assert.equal(offerDesignTitle(untitled, 'shopping', false), 'Coupon');
  assert.equal(offerDesignTitle(untitled, 'seal', true), 'Food & drink');
  assert.equal(offerDesignTitle(untitled, 'seal', false), 'Shop & save');
  const titled = { ...untitled, title: 'Weekend treat' };
  assert.equal(offerDesignTitle(titled, 'shopping', false), 'Weekend treat');
  assert.equal(offerDesignTitle(titled, 'seal', true), 'Weekend treat');
});

test('offer copy names the discount and how a shopper gets it', () => {
  const offer = {
    percent: 15,
    title: '',
    note: '',
    scope: 'all' as const,
    categoryIds: [],
    endsAt: null,
  };
  assert.equal(offerHeadline(offer), 'Discount coupon');
  assert.equal(
    offerHeadline({ ...offer, title: 'Spring treat' }),
    'Spring treat',
  );
  assert.equal(
    offerNote(offer, true),
    'The discount is applied automatically in your cart.',
  );
  assert.equal(
    offerNote(offer, false),
    'Mention this sale when you place your order.',
  );
  assert.equal(
    offerNote({ ...offer, note: 'Ask us at the counter.' }, true),
    'Ask us at the counter.',
  );
  const current = normalizeDesign({
    offerEnabled: true,
    offerPercent: 20,
    offerTitle: 'Weekend',
    offerNote: 'Two days only.',
  });
  assert.deepEqual(designWithPreset('bloom', current).offerTitle, 'Weekend');
  assert.equal(designWithPreset('bloom', current).offerPercent, 20);
  assert.equal(designWithPreset('bloom', current).offerEnabled, true);
});

test('sale labels cover only the categories in the live sale', () => {
  const categorySale = {
    percent: 20,
    title: '',
    note: '',
    scope: 'categories' as const,
    categoryIds: [categoryA],
    endsAt: null,
  };
  assert.equal(offerCoversCategory(categorySale, categoryA), true);
  assert.equal(offerCoversCategory(categorySale, categoryB), false);
  // An uncategorised or unknown row never inherits a category-scoped sale.
  assert.equal(offerCoversCategory(categorySale, undefined), false);
  assert.equal(offerCoversCategory(categorySale, 'uncategorized'), false);
  const wholeShop = { ...categorySale, scope: 'all' as const };
  assert.equal(offerCoversCategory(wholeShop, undefined), true);
  assert.equal(offerCoversCategory(wholeShop, categoryB), true);
  assert.equal(offerCoversCategory(null, categoryA), false);
  // Only a category-scoped sale lists categories above the shop tabs; an
  // all-shop sale would otherwise print the entire catalogue under that title.
  assert.equal(offerIsCategoryScoped(categorySale), true);
  assert.equal(offerIsCategoryScoped(wholeShop), false);
  assert.equal(offerIsCategoryScoped(null), false);

  // The six label designs rotate in a stable order across category positions.
  assert.deepEqual([0, 1, 2, 3, 4, 5].map(comboLabelAt), comboLabelVariants);
  assert.equal(comboLabelAt(6), comboLabelAt(0));
  assert.equal(comboLabelAt(-2), comboLabelAt(0));
  assert.equal(comboLabelAt(Number.NaN), comboLabelAt(0));
});

test('sale labels retint themselves from the shop brand and palette', () => {
  const keys = [
    '--combo-accent',
    '--combo-highlight',
    '--combo-ink',
    '--combo-paper',
  ];
  const green = saleLabelTheme('#254e40', 'ivory');
  const orange = saleLabelTheme('#f8741c', 'blush');
  const night = saleLabelTheme('#254e40', 'night');
  for (const theme of [green, orange, night])
    for (const key of keys)
      assert.match(theme[key] ?? '', /^#[\da-f]{6}$/iu, key);
  // Drawn from different brand and palette colors, not one fixed sticker pack.
  assert.notEqual(green['--combo-accent'], orange['--combo-accent']);
  assert.notEqual(green['--combo-highlight'], orange['--combo-highlight']);
  // A light palette reuses its paper tone, while the dark palette must keep
  // white text/outlines legible by not turning the sticker paper dark.
  assert.equal(green['--combo-paper'], '#fffdf7');
  assert.equal(night['--combo-paper'], '#ffffff');
  // Malformed brand input still renders a complete, safe label palette.
  const fallback = saleLabelTheme('not-a-color');
  for (const key of keys)
    assert.match(fallback[key] ?? '', /^#[\da-f]{6}$/iu, key);
});

test('pulse pairs the drifting 4:3 wall with a quiet cover', () => {
  const design = designWithPreset('pulse');
  assert.equal(design.postsLayout, 'drift');
  assert.equal(design.hero, 'minimal');
  assert.equal(design.rhythm, 'repeat2');
});

test('every layout tells the owner the picture shape it needs', () => {
  // Ratios are written for an owner, not a stylesheet: "3:4" or a short list
  // when one layout places photos in several frames.
  const ratioPattern = /^\d+(?:\.\d+)?:\d+(?: · \d+(?:\.\d+)?:\d+)*$/u;
  for (const layout of postLayouts) {
    const ratio = postLayoutInfo[layout].ratio;
    assert.ok(ratio, `${layout} needs a picture ratio`);
    assert.match(ratio, ratioPattern, layout);
  }
  for (const style of categoryIndexStyles) {
    const ratio = categoryIndexStyleInfo[style].ratio;
    if (style === 'chips') {
      assert.equal(ratio, null, 'chips render no category pictures');
      continue;
    }
    assert.ok(ratio, `${style} needs a picture ratio`);
    assert.match(ratio, ratioPattern, style);
  }
  for (const layout of catalogLayouts) {
    const ratio = catalogLayoutInfo[layout].ratio;
    if (layout === 'compact' || layout === 'menu') {
      assert.equal(ratio, null, `${layout} is a text-only grid`);
      continue;
    }
    assert.ok(ratio, `${layout} needs a picture ratio`);
    assert.match(ratio, ratioPattern, layout);
  }
  // The familiar crops stay recognisable instead of drifting into odd values.
  assert.equal(postLayoutInfo.grid.ratio, '3:4');
  assert.equal(postLayoutInfo.stack.ratio, '16:9');
  assert.equal(postLayoutInfo.wall.ratio, '1:1');
  assert.equal(categoryIndexStyleInfo.compact.ratio, '1:1');
  assert.equal(categoryIndexStyleInfo.poster.ratio, '1.72:1');
  assert.equal(catalogLayoutInfo.cards.ratio, '1:1');
  assert.equal(catalogLayoutInfo.gallery.ratio, '3:4');
});

test('theme tokens expose palette, type, shape and spacing', () => {
  const design = normalizeDesign({
    template: 'table',
    palette: 'sand',
    typography: 'editorial',
    shape: 'pill',
    density: 'airy',
  });
  const theme = designTheme(design);
  assert.equal(theme['--brand-surface'], '#f8f2e7');
  assert.equal(theme['--brand-ink'], '#2c261d');
  assert.match(theme['--shop-font-display'] ?? '', /serif/u);
  assert.equal(theme['--shop-control-radius'], '999px');
  assert.equal(theme['--shop-section-gap'], '46px');
});

import './StoreDesignStudio.css';
import {
  lazy,
  Suspense,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  BadgePercent,
  ChevronDown,
  Eye,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Maximize2,
  Palette,
  Ruler,
  Search,
  SlidersHorizontal,
  Type,
  Undo2,
  Wand2,
} from 'lucide-react';
import {
  catalogLayoutGroupInfo,
  catalogLayoutGroupOf,
  catalogLayoutGroups,
  catalogLayoutInfo,
  catalogLayouts,
  categoryIndexStyleInfo,
  categoryIndexStyles,
  comboLabelVariants,
  coverShapeChoices,
  designColors,
  designRhythms,
  densityChoices,
  hasSavedDesign,
  heroChoices,
  normalizeDesign,
  normalizeHexColor,
  offerDesignInfo,
  offerDesigns,
  offerDesignTitle,
  offerNote,
  paletteChoices,
  postLayoutInfo,
  postLayouts,
  resolveCategoryLayout,
  rhythmInfo,
  rhythmSummary,
  shapeChoices,
  shopOffer,
  shopOfferMaxPercent,
  shopOfferMinPercent,
  shopOfferNoteLimit,
  shopOfferTitleLimit,
  typographyChoices,
  type CatalogLayout,
  type CategoryIndexStyle,
  type CoverShape,
  type DesignColorSet,
  type DesignRhythm,
  type PostLayout,
  type StoreDesign,
} from '../../lib/design.ts';
import type { StoreCategory, StoreCategoryList } from '../../lib/api';
import {
  storePath,
  storePresentation,
  storePrimaryColor,
} from '../../lib/storefront';
import { getJson, mutate, panelError } from '../shared/panel-api';
import { Notice, PageTitle, useUnsaved } from '../shared/PanelUI';
import { SettingsSection } from '../shared/SettingsSections';
import { CoverEdge } from '../../components/CoverEdge';
import { OfferBanner } from '../../components/OfferBanner';
import { ComboOfferLabel } from '../../components/combo-labels';
import { catalogGrid } from '../../components/catalog';
import { useOwner, type OwnerStore } from './OwnerPanel';

// The real storefront preview is a large component tree (every product grid and
// the shop stylesheets). Loading it only when the design route renders keeps
// every other dashboard screen free of that weight.
const DesignPreviewStage = lazy(() =>
  import('./DesignPreview').then((module) => ({
    default: module.DesignPreviewStage,
  })),
);
const DesignPreviewDialog = lazy(() =>
  import('./DesignPreview').then((module) => ({
    default: module.DesignPreviewDialog,
  })),
);

type WireBoxes = readonly (readonly [number, number, number, number])[];

// A stable empty list keeps the query-derived memos from re-running while the
// owner has not asked for a custom design yet.
const EMPTY_CATEGORIES: StoreCategory[] = [];

// The post layouts most shops use. The rest stay one click away so opening the
// section for the first time does not present sixteen equal choices.
const commonPostLayouts: readonly PostLayout[] = [
  'grid',
  'masonry',
  'rail',
  'spotlight',
  'mosaic',
  'list',
];

const commonCoverShapes: readonly CoverShape[] = [
  'none',
  'waves',
  'curve',
  'triangle',
  'drops',
  'zigzag',
];

// Small wireframes make a layout choice understandable before it is applied.
const postWires: Record<PostLayout, WireBoxes> = {
  grid: [
    [2, 2, 11, 11],
    [15, 2, 11, 11],
    [28, 2, 10, 11],
    [2, 15, 11, 11],
    [15, 15, 11, 11],
    [28, 15, 10, 11],
  ],
  masonry: [
    [2, 2, 11, 15],
    [15, 2, 11, 9],
    [28, 2, 10, 17],
    [2, 19, 11, 7],
    [15, 13, 11, 13],
    [28, 21, 10, 5],
  ],
  rail: [
    [1, 3, 12, 22],
    [15, 3, 12, 22],
    [29, 3, 10, 22],
  ],
  spotlight: [
    [2, 2, 20, 24],
    [24, 2, 14, 11],
    [24, 15, 14, 11],
  ],
  mosaic: [
    [2, 2, 20, 11],
    [24, 2, 14, 11],
    [2, 15, 11, 11],
    [15, 15, 9, 11],
    [24, 15, 14, 11],
  ],
  modular: [
    [2, 2, 18, 18],
    [22, 2, 17, 8],
    [22, 12, 8, 8],
    [31, 12, 8, 8],
  ],
  frames: [
    [3, 3, 10, 9],
    [15, 3, 10, 9],
    [27, 3, 10, 9],
    [3, 15, 10, 9],
    [15, 15, 10, 9],
    [27, 15, 10, 9],
  ],
  wall: [
    [1, 1, 9, 8],
    [11, 1, 9, 8],
    [21, 1, 9, 8],
    [31, 1, 8, 8],
    [1, 10, 9, 8],
    [11, 10, 9, 8],
    [21, 10, 9, 8],
    [31, 10, 8, 8],
    [1, 19, 9, 8],
    [11, 19, 9, 8],
    [21, 19, 9, 8],
    [31, 19, 8, 8],
  ],
  list: [
    [2, 3, 7, 7],
    [11, 4, 26, 2],
    [11, 8, 16, 2],
    [2, 13, 7, 7],
    [11, 14, 26, 2],
    [11, 18, 16, 2],
    [2, 23, 7, 3],
  ],
  stack: [
    [2, 2, 36, 10],
    [2, 14, 36, 10],
  ],
  rows: [
    [2, 2, 36, 6],
    [2, 11, 36, 6],
    [2, 20, 36, 6],
  ],
  cover: [
    [2, 2, 36, 12],
    [2, 16, 8, 10],
    [12, 16, 8, 10],
    [22, 16, 7, 10],
    [31, 16, 7, 10],
  ],
  tiles: [
    [2, 2, 11, 8],
    [15, 2, 11, 8],
    [28, 2, 10, 8],
    [2, 14, 11, 8],
    [15, 14, 11, 8],
    [28, 14, 10, 8],
  ],
  reel: [
    [1, 6, 13, 10],
    [16, 6, 13, 10],
    [31, 6, 7, 10],
  ],
  stagger: [
    [2, 2, 11, 8],
    [15, 6, 11, 8],
    [28, 2, 10, 8],
    [2, 15, 11, 8],
    [15, 19, 11, 8],
    [28, 15, 10, 8],
  ],
  drift: [
    [1, 9, 11, 8],
    [14, 9, 11, 8],
    [27, 9, 11, 8],
    [40, 9, 4, 8],
  ],
};

function LayoutWire({ boxes }: { boxes: WireBoxes }) {
  return (
    <svg
      className="layout-wire"
      viewBox="0 0 40 28"
      aria-hidden="true"
      focusable="false"
    >
      {boxes.map(([x, y, width, height], index) => (
        <rect key={index} x={x} y={y} width={width} height={height} rx={1.4} />
      ))}
    </svg>
  );
}

// One wireframe per category directory style. Shapes are deliberately plain:
// posters are two big cards, light cards break into a 2x2, compact becomes a
// 3x2 grid and banners stay wide.
const categoryWires: Record<CategoryIndexStyle, WireBoxes> = {
  chips: [
    [2, 9, 10, 6],
    [14, 9, 10, 6],
    [26, 9, 10, 6],
  ],
  poster: [
    [2, 3, 18, 22],
    [20, 3, 18, 22],
  ],
  split: [
    [2, 3, 18, 10],
    [20, 3, 18, 10],
    [2, 16, 18, 9],
    [20, 16, 18, 9],
  ],
  tinted: [
    [2, 3, 18, 22],
    [20, 3, 18, 22],
  ],
  compact: [
    [2, 4, 11, 9],
    [14, 4, 11, 9],
    [26, 4, 12, 9],
    [2, 15, 11, 9],
    [14, 15, 11, 9],
    [26, 15, 12, 9],
  ],
  banner: [
    [2, 4, 36, 9],
    [2, 15, 36, 9],
  ],
};

function StudioSection({
  id,
  step,
  icon,
  title,
  hint,
  children,
}: {
  id: string;
  step: string;
  icon: typeof Palette;
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <SettingsSection
      id={id}
      step={step}
      icon={icon}
      title={title}
      hint={hint}
      className="design-card"
    >
      {children}
    </SettingsSection>
  );
}

/** One fine-tune section: closed rows stay scannable, one opens at a time. */
function TunePanel({
  id,
  step,
  icon: Icon,
  title,
  hint,
  summary,
  open,
  onToggle,
  children,
}: {
  id: string;
  step: string;
  icon: typeof Palette;
  title: string;
  hint: string;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`panel-card design-tune${open ? ' is-open' : ''}`}
    >
      <button
        type="button"
        className="design-tune-toggle"
        aria-label={`${title}. ${hint}. Current: ${summary}`}
        aria-expanded={open}
        aria-controls={open ? `${id}-content` : undefined}
        onClick={onToggle}
      >
        <span className="settings-section-icon" aria-hidden="true">
          <Icon size={18} />
        </span>
        <span className="design-tune-copy">
          <span className="design-tune-title">
            <span className="settings-section-step">{step}</span>
            {title}
          </span>
          <span className="design-tune-hint">{hint}</span>
        </span>
        <span className="design-tune-side">
          <span className="design-tune-current">{summary}</span>
          <ChevronDown size={18} aria-hidden="true" />
        </span>
      </button>
      {open && (
        <div id={`${id}-content`} className="design-tune-body">
          {children}
        </div>
      )}
    </section>
  );
}

/** The ratio badge beside a design's name; "No photo" is a valid design too. */
function RatioBadge({ ratio }: { ratio: string | null }) {
  return (
    <span
      className={`design-ratio${ratio ? '' : ' is-empty'}`}
      title={
        ratio
          ? `Photos are cropped to ${ratio}.`
          : 'This design uses no photos.'
      }
    >
      {ratio ?? 'No photo'}
    </span>
  );
}

function LayoutPicker<T extends string>({
  label,
  hint,
  layouts,
  info,
  wires,
  value,
  onChange,
}: {
  label: string;
  hint: string;
  layouts: readonly T[];
  info: Record<T, { label: string; hint: string; ratio: string | null }>;
  wires: Record<T, WireBoxes>;
  value: T;
  onChange: (layout: T) => void;
}) {
  return (
    <div className="design-layout-block">
      <div className="design-layout-heading">
        <strong>{label}</strong>
        <small className="panel-muted">{hint}</small>
      </div>
      <div className="design-layouts" role="group" aria-label={label}>
        {layouts.map((layout) => (
          <button
            key={layout}
            type="button"
            className={`design-layout ${value === layout ? 'is-selected' : ''}`}
            aria-pressed={value === layout}
            aria-label={`${info[layout].label}: ${info[layout].hint} Picture shape ${info[layout].ratio ?? 'none'}.`}
            title={info[layout].hint}
            onClick={() => onChange(layout)}
          >
            <LayoutWire boxes={wires[layout]} />
            <span className="design-layout-name">
              <strong>{info[layout].label}</strong>
              <RatioBadge ratio={info[layout].ratio} />
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** The grouped layout choices shared by the layout slots and each section row. */
function LayoutOptions() {
  return (
    <>
      {catalogLayoutGroups.map((group) => (
        <optgroup
          key={group}
          label={catalogLayoutGroupInfo[group].label}
          title={catalogLayoutGroupInfo[group].hint}
        >
          {catalogLayouts
            .filter((layout) => catalogLayoutGroupOf[layout] === group)
            .map((layout) => (
              <option key={layout} value={layout}>
                {catalogLayoutInfo[layout].label}
                {catalogLayoutInfo[layout].ratio
                  ? ` · ${catalogLayoutInfo[layout].ratio}`
                  : ' · no photo'}
              </option>
            ))}
        </optgroup>
      ))}
    </>
  );
}

/** One "Layout 1/2/3" slot: a tiny wireframe, the crop badge and the select. */
function LayoutSlot({
  label,
  value,
  onChange,
}: {
  label: string;
  value: CatalogLayout;
  onChange: (layout: CatalogLayout) => void;
}) {
  const info = catalogLayoutInfo[value];
  return (
    <label className="design-slot">
      <span className="design-slot-label">
        {label}
        <RatioBadge ratio={info.ratio} />
      </span>
      <span className="design-slot-row">
        <LayoutWire boxes={catalogGrid(value).wire} />
        <select
          value={value}
          onChange={(event) => onChange(event.target.value as CatalogLayout)}
          aria-label={`${label}: ${info.label}, picture shape ${info.ratio ?? 'none'}`}
        >
          <LayoutOptions />
        </select>
      </span>
      <span className="design-slot-hint">{info.hint}</span>
    </label>
  );
}

function DesignStudio({ store }: { store: OwnerStore }) {
  const { savedStore } = useOwner();
  const [design, setDesign] = useState<StoreDesign>(() =>
    normalizeDesign(store.designSettings),
  );
  const [brandColor, setBrandColor] = useState(() => storePrimaryColor(store));
  const [baseline, setBaseline] = useState(() =>
    JSON.stringify({
      design: normalizeDesign(store.designSettings),
      brandColor: storePrimaryColor(store),
    }),
  );
  // Most owners only need custom colors and a few style choices. The detailed
  // controls stay one click away instead of filling the whole page.
  const [fineTune, setFineTune] = useState(false);
  const [openTune, setOpenTune] = useState<string | null>(null);
  const [showAllPostLayouts, setShowAllPostLayouts] = useState(false);
  const [showAllCoverShapes, setShowAllCoverShapes] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [offerPercentText, setOfferPercentText] = useState(() =>
    String(design.offerPercent),
  );
  const custom = design.rhythm === 'custom';
  // Custom sections and a category-scoped sale both need the live category
  // list. It is cached under the same key, so opening the studio never spends
  // more than one request.
  const categoryQuery = useQuery({
    queryKey: ['categories', store.slug, 'my'],
    queryFn: ({ signal }) =>
      getJson<StoreCategoryList>(
        `stores/${encodeURIComponent(store.slug)}/categories/my`,
        signal,
      ),
    enabled:
      custom || (design.offerEnabled && design.offerScope === 'categories'),
  });
  const categories = categoryQuery.data?.items;
  const categoryList = categories ?? EMPTY_CATEGORIES;
  // The shop's real sections are what a custom design gives a layout to. A
  // category-scoped sale also needs those live ids, otherwise its preview
  // labels and sale rail could not match the selected categories.
  const previewCategories = useMemo(
    () =>
      custom || (design.offerEnabled && design.offerScope === 'categories')
        ? categories
        : undefined,
    [custom, categories, design.offerEnabled, design.offerScope],
  );
  const overriddenIds = useMemo(
    () => new Set(design.categoryLayouts.map((entry) => entry.categoryId)),
    [design.categoryLayouts],
  );
  const customLayoutCount = categoryList.filter((category) =>
    overriddenIds.has(category.id),
  ).length;
  const filteredCategories = useMemo(() => {
    const term = categoryFilter.trim().toLowerCase();
    if (!term) return categoryList;
    return categoryList.filter((category) =>
      category.name.toLowerCase().includes(term),
    );
  }, [categoryList, categoryFilter]);
  const snapshot = JSON.stringify({ design, brandColor });
  const dirty = snapshot !== baseline;
  const savedDesignExists = hasSavedDesign(store.designSettings);
  useUnsaved(dirty);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  // The percent field accepts a half-typed value; the saved design only follows
  // a whole percentage inside the offer's range. Undo re-syncs it.
  useEffect(() => {
    setOfferPercentText(String(design.offerPercent));
  }, [design.offerPercent]);

  const pageColors = designColors(design);
  const previewStore = { ...store, brandColor, designSettings: design };
  const preview = storePresentation(previewStore);
  const cartEnabled = store.enableCart !== false;
  const offerPlaceholder = {
    percent: design.offerPercent,
    title: '',
    note: '',
    scope: design.offerScope,
    categoryIds: design.offerCategoryIds,
    endsAt: design.offerEndsAt || null,
  };
  const headlinePlaceholder = offerDesignTitle(
    offerPlaceholder,
    design.offerDesign,
    preview.restaurant,
  );
  const notePlaceholder = offerNote(offerPlaceholder, cartEnabled);
  const typography = typographyChoices();
  const palettes = paletteChoices();
  const shapes = shapeChoices();
  const densities = densityChoices();
  const heroes = heroChoices();
  const coverStyles = coverShapeChoices();
  const liveOffer = shopOffer(design);
  const paletteLabel = design.customColors
    ? 'Your own colors'
    : (palettes.find((entry) => entry.key === design.palette)?.label ??
      'Palette');
  const fontLabel =
    typography.find((entry) => entry.key === design.typography)?.label ??
    'Font';
  const postLayoutChoices: readonly PostLayout[] = showAllPostLayouts
    ? postLayouts
    : commonPostLayouts.includes(design.postsLayout)
      ? commonPostLayouts
      : [...commonPostLayouts, design.postsLayout];
  const postSummary = postLayoutInfo[design.postsLayout].label;
  const sectionSummary = rhythmInfo[design.rhythm].label;
  const saleSummary = liveOffer
    ? `${liveOffer.percent}% off · ${
        liveOffer.scope === 'categories' ? 'selected categories' : 'all shop'
      }`
    : design.offerEnabled
      ? 'Not live'
      : 'Off';
  const categorySummary =
    categoryIndexStyleInfo[design.categoryIndexStyle].label;
  const colorSummary = `${paletteLabel} · ${fontLabel}`;
  const finishingSummary = `${
    heroes.find((entry) => entry.key === design.hero)?.label ?? 'Classic'
  } cover · ${
    shapes.find((entry) => entry.key === design.shape)?.label ?? 'Soft'
  } corners`;
  const coverShapeOptions = showAllCoverShapes
    ? coverStyles
    : coverStyles.filter(
        (choice) =>
          commonCoverShapes.includes(choice.key) ||
          choice.key === design.coverShape,
      );

  const update = (patch: Partial<StoreDesign>) =>
    setDesign((current) => ({ ...current, ...patch }));

  function toggleTune(id: string) {
    setOpenTune((current) => (current === id ? null : id));
  }

  function chooseBrandColor(value: string) {
    const color = normalizeHexColor(value);
    if (color) setBrandColor(color);
  }

  /** A custom page color is stored as one complete set so no slot is half-set. */
  function choosePageColor(key: keyof DesignColorSet, value: string) {
    const color = normalizeHexColor(value);
    if (!color) return;
    setDesign((current) => ({
      ...current,
      customColors: { ...designColors(current), [key]: color },
    }));
  }

  function toggleOfferCategory(categoryId: string) {
    setDesign((current) => ({
      ...current,
      offerScope: 'categories',
      offerCategoryIds: current.offerCategoryIds.includes(categoryId)
        ? current.offerCategoryIds.filter((id) => id !== categoryId)
        : [...current.offerCategoryIds, categoryId],
    }));
  }

  /**
   * Choosing a rhythm is a decision for every section. A repeating rhythm or a
   * single layout therefore drops the per-section picks (otherwise they would
   * keep winning on the shop page and the choice would look ignored).
   */
  function chooseRhythm(rhythm: DesignRhythm) {
    setDesign((current) => ({
      ...current,
      rhythm,
      categoryLayouts: rhythm === 'custom' ? current.categoryLayouts : [],
    }));
  }

  /**
   * The row select. Layout 1 is the custom fallback, so picking it means "no
   * override": dropping the entry keeps the saved JSON small and the unsaved
   * badge honest when an owner only tries the default.
   */
  function chooseCategoryLayout(categoryId: string, layout: CatalogLayout) {
    setDesign((current) => {
      const existing = current.categoryLayouts.find(
        (entry) => entry.categoryId === categoryId,
      );
      if (layout === current.catalogLayout) {
        if (!existing) return current;
        return {
          ...current,
          categoryLayouts: current.categoryLayouts.filter(
            (entry) => entry.categoryId !== categoryId,
          ),
        };
      }
      if (existing) {
        return {
          ...current,
          categoryLayouts: current.categoryLayouts.map((entry) =>
            entry.categoryId === categoryId ? { ...entry, layout } : entry,
          ),
        };
      }
      return {
        ...current,
        categoryLayouts: [...current.categoryLayouts, { categoryId, layout }],
      };
    });
  }

  /** Back to the default layout for every section, without touching anything else. */
  function resetCategoryLayouts() {
    setDesign((current) => ({ ...current, categoryLayouts: [] }));
  }

  /** Changing the default in custom mode also drops now-redundant picks. */
  function chooseDefaultLayout(catalogLayout: CatalogLayout) {
    setDesign((current) =>
      current.rhythm === 'custom'
        ? {
            ...current,
            catalogLayout,
            categoryLayouts: current.categoryLayouts.filter(
              (entry) => entry.layout !== catalogLayout,
            ),
          }
        : { ...current, catalogLayout },
    );
  }

  function undo() {
    const saved = JSON.parse(baseline) as {
      design: StoreDesign;
      brandColor: string;
    };
    setDesign(saved.design);
    setBrandColor(saved.brandColor);
    setError('');
    setNotice('');
  }

  function openPreview() {
    setError('');
    setPreviewOpen(true);
  }

  function savedBrandColor() {
    return (JSON.parse(baseline) as { brandColor: string }).brandColor;
  }

  async function save() {
    if (busy || !dirty) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      // A section deleted since the last save leaves a dead override behind.
      // Drop those here when the live list is known, on top of the API's own
      // authoritative prune, so the same design is loaded next time.
      const liveIds = categories
        ? new Set(categories.map((category) => category.id))
        : null;
      const offerCategoryIds = liveIds
        ? design.offerCategoryIds.filter((id) => liveIds.has(id))
        : design.offerCategoryIds;
      if (
        design.offerEnabled &&
        design.offerScope === 'categories' &&
        offerCategoryIds.length === 0
      ) {
        setError('Choose at least one category for the sale.');
        return;
      }
      const payload = {
        ...design,
        categoryLayouts: liveIds
          ? design.categoryLayouts.filter((entry) =>
              liveIds.has(entry.categoryId),
            )
          : design.categoryLayouts,
        offerCategoryIds,
        // An empty date input means "no end date"; omit it rather than sending
        // an invalid empty calendar day.
        offerEndsAt: design.offerEndsAt || undefined,
      };
      const updated = await mutate<OwnerStore>(
        `stores/${encodeURIComponent(store.slug)}`,
        {
          designSettings: payload,
          // Do not write a default color back into a shop that never chose
          // one; the storefront already derives the right fallback.
          ...(brandColor !== savedBrandColor() ? { brandColor } : {}),
        },
        'PATCH',
      );
      await savedStore(updated);
      const saved = normalizeDesign(updated.designSettings);
      const savedBrand = storePrimaryColor(updated);
      setDesign(saved);
      setBrandColor(savedBrand);
      setBaseline(JSON.stringify({ design: saved, brandColor: savedBrand }));
      setNotice('Saved. Your shop now uses this design.');
    } catch (e) {
      setError(panelError(e));
    } finally {
      setBusy(false);
    }
  }

  async function removeDesign() {
    if (busy) return;
    if (
      !window.confirm(
        'Remove your custom design and return to the classic shop look?',
      )
    )
      return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const updated = await mutate<OwnerStore>(
        `stores/${encodeURIComponent(store.slug)}`,
        {
          designSettings: null,
          ...(brandColor !== savedBrandColor() ? { brandColor } : {}),
        },
        'PATCH',
      );
      await savedStore(updated);
      const cleared = normalizeDesign(null);
      const savedBrand = storePrimaryColor(updated);
      setDesign(cleared);
      setBrandColor(savedBrand);
      setBaseline(JSON.stringify({ design: cleared, brandColor: savedBrand }));
      setNotice('Back to the classic shop look.');
    } catch (e) {
      setError(panelError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle
        eyebrow="SHOP DESIGN"
        title={fineTune ? 'Fine-tune every detail.' : 'Make your shop yours.'}
        description={
          fineTune
            ? 'Choose a section below and change what you need. The live preview updates as you go.'
            : 'Pick your own colors, font style and corners. The live preview shows every change; press Save when it looks right.'
        }
        action={
          <div className="design-head-actions">
            <button
              type="button"
              className="panel-secondary"
              onClick={() => openPreview()}
            >
              <Eye size={16} aria-hidden="true" /> Preview design
            </button>
            {store.status === 'active' && (
              <Link
                className="panel-secondary"
                to={storePath(store.slug)}
                target="_blank"
                rel="noreferrer"
              >
                View my shop <ArrowUpRight size={16} />
              </Link>
            )}
          </div>
        }
      />
      {!savedDesignExists && (
        <Notice>
          Your shop still has the classic look. Pick your colors and style,
          check the preview, then press Save to make them live.
        </Notice>
      )}
      <div className="design-studio">
        <div className="design-studio-main">
          <div
            className="design-mode-switch"
            role="group"
            aria-label="Design editing mode"
          >
            <button
              type="button"
              className={`design-mode-option${fineTune ? '' : ' is-selected'}`}
              aria-pressed={!fineTune}
              onClick={() => setFineTune(false)}
            >
              <strong>
                <Palette size={14} aria-hidden="true" /> Simple
              </strong>
              <small>Pick your own colors and style.</small>
            </button>
            <button
              type="button"
              className={`design-mode-option${fineTune ? ' is-selected' : ''}`}
              aria-pressed={fineTune}
              onClick={() => setFineTune(true)}
            >
              <strong>
                <SlidersHorizontal size={14} aria-hidden="true" /> Fine-tune
              </strong>
              <small>Change any detail.</small>
            </button>
          </div>
          {!fineTune && (
            <StudioSection
              id="design-simple"
              step="01"
              icon={Palette}
              title="Colors & style"
              hint="Pick your own colors, font style and corners. The preview updates as you go."
            >
              <div className="design-control design-color-control">
                <strong>Colors</strong>
                <div className="design-color-grid">
                  <label className="design-color-field">
                    <input
                      type="color"
                      value={brandColor}
                      aria-label="Main color"
                      onChange={(event) => chooseBrandColor(event.target.value)}
                    />
                    <span className="design-color-copy">
                      <strong>Main color</strong>
                      <small>Buttons and links</small>
                    </span>
                    <code className="design-color-value">
                      {brandColor.toUpperCase()}
                    </code>
                  </label>
                  <label className="design-color-field">
                    <input
                      type="color"
                      value={pageColors.surface}
                      aria-label="Background color"
                      onChange={(event) =>
                        choosePageColor('surface', event.target.value)
                      }
                    />
                    <span className="design-color-copy">
                      <strong>Background</strong>
                      <small>Page and cards</small>
                    </span>
                    <code className="design-color-value">
                      {pageColors.surface.toUpperCase()}
                    </code>
                  </label>
                  <label className="design-color-field">
                    <input
                      type="color"
                      value={pageColors.ink}
                      aria-label="Text color"
                      onChange={(event) =>
                        choosePageColor('ink', event.target.value)
                      }
                    />
                    <span className="design-color-copy">
                      <strong>Text</strong>
                      <small>Titles and body text</small>
                    </span>
                    <code className="design-color-value">
                      {pageColors.ink.toUpperCase()}
                    </code>
                  </label>
                  <label className="design-color-field">
                    <input
                      type="color"
                      value={pageColors.accent}
                      aria-label="Accent color"
                      onChange={(event) =>
                        choosePageColor('accent', event.target.value)
                      }
                    />
                    <span className="design-color-copy">
                      <strong>Accent</strong>
                      <small>Highlights and decoration</small>
                    </span>
                    <code className="design-color-value">
                      {pageColors.accent.toUpperCase()}
                    </code>
                  </label>
                </div>
              </div>
              <div className="design-quick-grid">
                <div className="design-control">
                  <strong>Font style</strong>
                  <div className="design-typefaces">
                    {typography.map((choice) => (
                      <button
                        key={choice.key}
                        type="button"
                        className={`design-typeface ${design.typography === choice.key ? 'is-selected' : ''}`}
                        aria-pressed={design.typography === choice.key}
                        onClick={() => update({ typography: choice.key })}
                      >
                        <span style={{ fontFamily: choice.display }}>Aa</span>
                        {choice.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="design-control">
                  <strong>Corners</strong>
                  <div className="design-shapes">
                    {shapes.map((choice) => (
                      <button
                        key={choice.key}
                        type="button"
                        className={`design-shape ${design.shape === choice.key ? 'is-selected' : ''}`}
                        aria-pressed={design.shape === choice.key}
                        title={choice.note}
                        onClick={() => update({ shape: choice.key })}
                      >
                        <i style={{ borderRadius: choice.radius }} />
                        {choice.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <p className="design-fineprint panel-muted">
                <Palette size={13} aria-hidden="true" />
                <span>
                  The logo lives in{' '}
                  <Link to="/dashboard/store">Store editor</Link>. Post layouts,
                  section layouts, the sale and cover styles are under
                  Fine-tune.
                </span>
              </p>
            </StudioSection>
          )}
          {fineTune && (
            <>
              <TunePanel
                id="design-posts"
                step="01"
                icon={LayoutGrid}
                title="Post layout"
                hint="Choose how photos in your posts are arranged."
                summary={postSummary}
                open={openTune === 'design-posts'}
                onToggle={() => toggleTune('design-posts')}
              >
                <LayoutPicker
                  label="Posts"
                  hint="Tap a layout to preview it."
                  layouts={postLayoutChoices}
                  info={postLayoutInfo}
                  wires={postWires}
                  value={design.postsLayout}
                  onChange={(postsLayout) => update({ postsLayout })}
                />
                <div className="design-layout-more">
                  <button
                    type="button"
                    className="design-show-all"
                    onClick={() => setShowAllPostLayouts((current) => !current)}
                  >
                    {showAllPostLayouts
                      ? 'Show fewer layouts'
                      : `Show all ${postLayouts.length} layouts`}
                  </button>
                </div>
              </TunePanel>

              <TunePanel
                id="design-sections"
                step="02"
                icon={Layers}
                title={
                  preview.restaurant ? 'Menu sections' : 'Product sections'
                }
                hint="Choose how items are shown in your sections."
                summary={sectionSummary}
                open={openTune === 'design-sections'}
                onToggle={() => toggleTune('design-sections')}
              >
                <div
                  className="design-pattern-options"
                  role="radiogroup"
                  aria-label="Section rhythm"
                >
                  {designRhythms.map((rhythm) => (
                    <button
                      key={rhythm}
                      type="button"
                      role="radio"
                      aria-checked={design.rhythm === rhythm}
                      className={`design-pattern ${design.rhythm === rhythm ? 'is-selected' : ''}`}
                      onClick={() => chooseRhythm(rhythm)}
                    >
                      <span className={`design-pattern-art is-${rhythm}`}>
                        <i />
                        <i />
                        <i />
                        {rhythm === 'custom' && <i />}
                      </span>
                      <strong>{rhythmInfo[rhythm].label}</strong>
                      <small>{rhythmInfo[rhythm].hint}</small>
                    </button>
                  ))}
                </div>
                <div className="design-slots">
                  <LayoutSlot
                    label={custom ? 'Default layout' : 'Layout 1'}
                    value={design.catalogLayout}
                    onChange={chooseDefaultLayout}
                  />
                  {(design.rhythm === 'repeat2' ||
                    design.rhythm === 'repeat3') && (
                    <LayoutSlot
                      label="Layout 2"
                      value={design.accentLayout}
                      onChange={(accentLayout) => update({ accentLayout })}
                    />
                  )}
                  {design.rhythm === 'repeat3' && (
                    <LayoutSlot
                      label="Layout 3"
                      value={design.thirdLayout}
                      onChange={(thirdLayout) => update({ thirdLayout })}
                    />
                  )}
                </div>

                {custom && (
                  <div className="design-custom">
                    <div className="design-custom-head">
                      <div>
                        <strong>Your sections</strong>
                        <small className="panel-muted">
                          {categoryQuery.isPending
                            ? 'Loading the sections of your shop…'
                            : `${customLayoutCount} of ${categoryList.length} ${
                                categoryList.length === 1
                                  ? 'section has'
                                  : 'sections have'
                              } their own layout.`}
                        </small>
                      </div>
                      {customLayoutCount > 0 && (
                        <button
                          type="button"
                          className="design-custom-reset"
                          onClick={resetCategoryLayouts}
                        >
                          <Undo2 size={13} aria-hidden="true" /> Reset all
                        </button>
                      )}
                    </div>
                    {categoryQuery.isPending ? (
                      <p className="design-custom-empty panel-muted">
                        Loading sections…
                      </p>
                    ) : categoryQuery.isError ? (
                      <p className="design-custom-empty is-error" role="alert">
                        Your sections couldn’t load.{' '}
                        <button
                          type="button"
                          className="design-custom-retry"
                          onClick={() => void categoryQuery.refetch()}
                        >
                          Try again
                        </button>
                      </p>
                    ) : categoryList.length === 0 ? (
                      <p className="design-custom-empty panel-muted">
                        No sections yet. Add them in{' '}
                        <Link to="/dashboard/products">
                          Products / menu → Manage categories
                        </Link>{' '}
                        and come back to give each one a layout.
                      </p>
                    ) : (
                      <>
                        {categoryList.length > 6 && (
                          <label className="design-custom-search">
                            <Search size={14} aria-hidden="true" />
                            <input
                              type="search"
                              value={categoryFilter}
                              placeholder="Find a section"
                              aria-label="Find a section"
                              onChange={(event) =>
                                setCategoryFilter(event.target.value)
                              }
                            />
                          </label>
                        )}
                        <ul className="design-custom-list">
                          {filteredCategories.map((category) => {
                            const position = categoryList.indexOf(category);
                            const layout = resolveCategoryLayout(
                              design,
                              position,
                              category.id,
                            );
                            const own = overriddenIds.has(category.id);
                            const count = category.productCount ?? 0;
                            return (
                              <li
                                className="design-custom-row"
                                key={category.id}
                              >
                                <span className="design-custom-name">
                                  <span className="design-custom-title">
                                    <strong className="notranslate" dir="auto">
                                      {category.name}
                                    </strong>
                                    <RatioBadge
                                      ratio={catalogLayoutInfo[layout].ratio}
                                    />
                                  </span>
                                  <small>
                                    {count} {count === 1 ? 'item' : 'items'} ·{' '}
                                    {own ? 'own layout' : 'default layout'}
                                  </small>
                                </span>
                                <span
                                  className="design-custom-wire"
                                  aria-hidden="true"
                                >
                                  <LayoutWire
                                    boxes={catalogGrid(layout).wire}
                                  />
                                </span>
                                <select
                                  value={layout}
                                  aria-label={`Layout for ${category.name}`}
                                  onChange={(event) =>
                                    chooseCategoryLayout(
                                      category.id,
                                      event.target.value as CatalogLayout,
                                    )
                                  }
                                >
                                  <LayoutOptions />
                                </select>
                              </li>
                            );
                          })}
                        </ul>
                        {filteredCategories.length === 0 && (
                          <p className="design-custom-empty panel-muted">
                            No section matches “{categoryFilter.trim()}”.
                          </p>
                        )}
                        <p className="design-fineprint panel-muted">
                          <ImageIcon size={13} aria-hidden="true" />
                          <span>
                            Each section keeps its layout when you move it.
                            Items without a section use the default layout.
                            Switching to a repeating layout clears these
                            choices.
                          </span>
                        </p>
                      </>
                    )}
                  </div>
                )}

                {!custom && design.categoryLayouts.length > 0 && (
                  <div className="design-custom-legacy" role="status">
                    <p>
                      <strong>{design.categoryLayouts.length}</strong>{' '}
                      {design.categoryLayouts.length === 1
                        ? 'saved section layout still overrides'
                        : 'saved section layouts still override'}{' '}
                      this rhythm.
                    </p>
                    <div className="design-custom-legacy-actions">
                      <button
                        type="button"
                        className="panel-secondary"
                        onClick={() => update({ rhythm: 'custom' })}
                      >
                        Edit section layouts
                      </button>
                      <button
                        type="button"
                        className="panel-secondary"
                        onClick={resetCategoryLayouts}
                      >
                        Clear them
                      </button>
                    </div>
                  </div>
                )}
              </TunePanel>

              <TunePanel
                id="design-offer"
                step="03"
                icon={BadgePercent}
                title="Sale"
                hint="Optional. Give shoppers a percentage off."
                summary={saleSummary}
                open={openTune === 'design-offer'}
                onToggle={() => toggleTune('design-offer')}
              >
                <div className="design-offer">
                  <label className="panel-toggle">
                    <input
                      type="checkbox"
                      checked={design.offerEnabled}
                      onChange={(event) =>
                        update({ offerEnabled: event.target.checked })
                      }
                    />
                    Run a sale
                  </label>
                  {design.offerEnabled && (
                    <>
                      <fieldset className="design-offer-scope">
                        <legend>Sale applies to</legend>
                        <div className="design-offer-scope-options">
                          <label
                            className={`design-offer-scope-option ${
                              design.offerScope === 'all' ? 'is-selected' : ''
                            }`}
                          >
                            <input
                              type="radio"
                              name="offer-scope"
                              checked={design.offerScope === 'all'}
                              onChange={() => update({ offerScope: 'all' })}
                            />
                            <span>
                              <strong>All shop</strong>
                              <small>Every item is discounted.</small>
                            </span>
                          </label>
                          <label
                            className={`design-offer-scope-option ${
                              design.offerScope === 'categories'
                                ? 'is-selected'
                                : ''
                            }`}
                          >
                            <input
                              type="radio"
                              name="offer-scope"
                              checked={design.offerScope === 'categories'}
                              onChange={() =>
                                update({ offerScope: 'categories' })
                              }
                            />
                            <span>
                              <strong>Selected categories</strong>
                              <small>Only items in the chosen sections.</small>
                            </span>
                          </label>
                        </div>
                      </fieldset>
                      {design.offerScope === 'categories' && (
                        <fieldset className="design-offer-categories">
                          <legend>
                            Categories{' '}
                            <small>
                              {design.offerCategoryIds.length} selected
                            </small>
                          </legend>
                          {categoryQuery.isLoading ? (
                            <p className="panel-muted">Loading categories…</p>
                          ) : categoryQuery.isError ? (
                            <p className="panel-muted">
                              Categories couldn’t load.{' '}
                              <button
                                type="button"
                                className="design-offer-link"
                                onClick={() => void categoryQuery.refetch()}
                              >
                                Try again
                              </button>
                            </p>
                          ) : categoryList.length === 0 ? (
                            <p className="panel-muted">
                              No categories yet. Create a category first, or run
                              the sale on the whole shop.
                            </p>
                          ) : (
                            <div className="design-offer-category-list">
                              {categoryList.map((category) => (
                                <label
                                  key={category.id}
                                  className="design-offer-category"
                                >
                                  <input
                                    type="checkbox"
                                    checked={design.offerCategoryIds.includes(
                                      category.id,
                                    )}
                                    onChange={() =>
                                      toggleOfferCategory(category.id)
                                    }
                                  />
                                  <span className="notranslate" dir="auto">
                                    {category.name}
                                  </span>
                                </label>
                              ))}
                            </div>
                          )}
                          {design.offerCategoryIds.length === 0 && (
                            <p className="design-offer-hint">
                              Choose at least one category for this sale.
                            </p>
                          )}
                        </fieldset>
                      )}
                      <div className="design-offer-grid">
                        <label className="design-offer-field design-offer-percent">
                          <span>Discount</span>
                          <span className="design-offer-input">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={shopOfferMinPercent}
                              max={shopOfferMaxPercent}
                              step={1}
                              value={offerPercentText}
                              aria-label="Sale percentage"
                              onChange={(event) => {
                                const value = event.target.value;
                                setOfferPercentText(value);
                                const percent = Number(value);
                                if (
                                  Number.isInteger(percent) &&
                                  percent >= shopOfferMinPercent &&
                                  percent <= shopOfferMaxPercent
                                )
                                  update({ offerPercent: percent });
                              }}
                              onBlur={() =>
                                setOfferPercentText(String(design.offerPercent))
                              }
                            />
                            <span aria-hidden="true">%</span>
                          </span>
                        </label>
                        <div
                          className="design-offer-presets"
                          role="group"
                          aria-label="Sale presets"
                        >
                          {[10, 15, 20, 25, 30].map((percent) => (
                            <button
                              key={percent}
                              type="button"
                              className={`design-offer-preset ${
                                design.offerPercent === percent
                                  ? 'is-selected'
                                  : ''
                              }`}
                              aria-pressed={design.offerPercent === percent}
                              onClick={() => {
                                update({ offerPercent: percent });
                                setOfferPercentText(String(percent));
                              }}
                            >
                              {percent}%
                            </button>
                          ))}
                        </div>
                        <label className="design-offer-field">
                          <span>
                            Ends <small>optional</small>
                          </span>
                          <input
                            type="date"
                            value={design.offerEndsAt}
                            aria-label="Sale end date"
                            onChange={(event) =>
                              update({ offerEndsAt: event.target.value })
                            }
                          />
                        </label>
                        <p className="design-offer-date-hint panel-muted">
                          Leave empty to keep the sale running.
                        </p>
                      </div>
                      <details className="design-more">
                        <summary>More sale options</summary>
                        <div className="design-more-body">
                          <label className="design-offer-field">
                            <span>
                              Coupon title <small>optional</small>
                            </span>
                            <input
                              type="text"
                              maxLength={shopOfferTitleLimit}
                              value={design.offerTitle}
                              placeholder={headlinePlaceholder}
                              onChange={(event) =>
                                update({ offerTitle: event.target.value })
                              }
                            />
                          </label>
                          <label className="design-offer-field">
                            <span>
                              Small note <small>optional</small>
                            </span>
                            <input
                              type="text"
                              maxLength={shopOfferNoteLimit}
                              value={design.offerNote}
                              placeholder={notePlaceholder}
                              onChange={(event) =>
                                update({ offerNote: event.target.value })
                              }
                            />
                          </label>
                          <fieldset className="design-offer-designs">
                            <legend>Coupon design</legend>
                            <div className="design-offer-design-options">
                              {offerDesigns.map((option) => (
                                <label
                                  key={option}
                                  className={`design-offer-design-option ${
                                    design.offerDesign === option
                                      ? 'is-selected'
                                      : ''
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name="offer-design"
                                    checked={design.offerDesign === option}
                                    onChange={() =>
                                      update({ offerDesign: option })
                                    }
                                  />
                                  <span>
                                    <strong>
                                      {offerDesignInfo[option].label}
                                    </strong>
                                    <small>
                                      {offerDesignInfo[option].hint}
                                    </small>
                                  </span>
                                </label>
                              ))}
                            </div>
                          </fieldset>
                          <div
                            className="design-offer-preview"
                            style={preview.theme as CSSProperties}
                          >
                            <p className="panel-eyebrow">SALE COUPON PREVIEW</p>
                            {design.offerScope === 'categories' &&
                            design.offerCategoryIds.length === 0 ? (
                              <p className="panel-muted">
                                Choose at least one category to preview the
                                coupon.
                              </p>
                            ) : !shopOffer(design) ? (
                              <p className="panel-muted">
                                This sale has ended. Choose a later end date or
                                clear it to preview the coupon.
                              </p>
                            ) : (
                              <OfferBanner
                                key={design.offerDesign}
                                design={design}
                                restaurant={preview.restaurant}
                                cartEnabled={cartEnabled}
                                shopName={store.name}
                                shopSlug={store.slug}
                                logoKey={store.logoKey}
                              />
                            )}
                          </div>
                          {shopOffer(design) && (
                            <div
                              className="design-offer-labels"
                              style={preview.theme as CSSProperties}
                            >
                              <p className="panel-eyebrow">CATEGORY STICKERS</p>
                              <div className="design-offer-label-row">
                                {comboLabelVariants.map((variant) => (
                                  <ComboOfferLabel
                                    key={variant}
                                    variant={variant}
                                    percent={design.offerPercent}
                                  />
                                ))}
                              </div>
                              <p className="panel-muted">
                                Discounted categories wear one of these six
                                Combo Offer labels. They follow the category
                                order, take their colors from your shop brand
                                and palette, and share the same sale percentage
                                as the coupon.
                              </p>
                            </div>
                          )}
                          <p className="design-fineprint panel-muted">
                            <BadgePercent size={13} aria-hidden="true" />
                            <span>
                              {cartEnabled
                                ? design.offerScope === 'categories'
                                  ? 'The coupon appears on shop pages. Only items in the selected categories are discounted in the cart and the WhatsApp order; other items keep their price.'
                                  : 'The coupon appears on shop pages, and the percentage is deducted from every cart line and the WhatsApp order total.'
                                : 'Your cart is turned off, so the coupon asks shoppers to mention the sale when they order. Turn the cart on to deduct it automatically.'}
                            </span>
                          </p>
                        </div>
                      </details>
                    </>
                  )}
                </div>
              </TunePanel>

              <TunePanel
                id="design-categories"
                step="04"
                icon={ImageIcon}
                title="Category cards"
                hint="The cards shoppers use to open a category."
                summary={categorySummary}
                open={openTune === 'design-categories'}
                onToggle={() => toggleTune('design-categories')}
              >
                <LayoutPicker
                  label="Card style"
                  hint="Choose how categories look at the top of your shop."
                  layouts={categoryIndexStyles}
                  info={categoryIndexStyleInfo}
                  wires={categoryWires}
                  value={design.categoryIndexStyle}
                  onChange={(categoryIndexStyle) =>
                    update({ categoryIndexStyle })
                  }
                />
                <label className="panel-toggle">
                  <input
                    type="checkbox"
                    checked={design.showCategoryImages}
                    onChange={(event) =>
                      update({ showCategoryImages: event.target.checked })
                    }
                  />
                  Show category pictures
                </label>
                <details className="design-more">
                  <summary>More card options</summary>
                  <div className="design-more-body">
                    <div className="design-toggles">
                      <label className="panel-toggle">
                        <input
                          type="checkbox"
                          checked={design.showCategoryAction}
                          onChange={(event) =>
                            update({ showCategoryAction: event.target.checked })
                          }
                        />
                        Show the “Learn more” link
                      </label>
                      <label className="panel-toggle">
                        <input
                          type="checkbox"
                          checked={design.splitCategoryTitle}
                          onChange={(event) =>
                            update({
                              splitCategoryTitle: event.target.checked,
                            })
                          }
                        />
                        Split the name into two tones
                      </label>
                    </div>
                    <p className="design-fineprint panel-muted">
                      <ImageIcon size={13} aria-hidden="true" />
                      <span>
                        Add category pictures in{' '}
                        <Link to="/dashboard/products">Manage categories</Link>.
                      </span>
                    </p>
                  </div>
                </details>
              </TunePanel>

              <TunePanel
                id="design-style"
                step="05"
                icon={Type}
                title="Colors & fonts"
                hint="Use a ready palette or your own colors, and pick a font."
                summary={colorSummary}
                open={openTune === 'design-style'}
                onToggle={() => toggleTune('design-style')}
              >
                <div className="design-quick-grid">
                  <div className="design-control">
                    <strong>Palette</strong>
                    {design.customColors && (
                      <small className="design-palette-note panel-muted">
                        You are using your own colors. Choosing a palette here
                        replaces them.
                      </small>
                    )}
                    <div className="design-palettes">
                      {palettes.map((choice) => (
                        <button
                          key={choice.key}
                          type="button"
                          className={`design-palette ${
                            !design.customColors &&
                            design.palette === choice.key
                              ? 'is-selected'
                              : ''
                          }`}
                          aria-pressed={
                            !design.customColors &&
                            design.palette === choice.key
                          }
                          onClick={() =>
                            update({ palette: choice.key, customColors: null })
                          }
                        >
                          <span
                            className="design-palette-swatch"
                            style={{
                              background: choice.surface,
                              borderColor: choice.ink,
                            }}
                          >
                            <i style={{ background: choice.accent }} />
                            <b style={{ background: choice.ink }} />
                          </span>
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="design-control">
                    <strong>Font</strong>
                    <div className="design-typefaces">
                      {typography.map((choice) => (
                        <button
                          key={choice.key}
                          type="button"
                          className={`design-typeface ${design.typography === choice.key ? 'is-selected' : ''}`}
                          aria-pressed={design.typography === choice.key}
                          onClick={() => update({ typography: choice.key })}
                        >
                          <span style={{ fontFamily: choice.display }}>Aa</span>
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="design-fineprint panel-muted">
                  <Palette size={13} aria-hidden="true" />
                  <span>
                    Logo lives in{' '}
                    <Link to="/dashboard/store">Store editor</Link>.
                  </span>
                </p>
              </TunePanel>

              <TunePanel
                id="design-advanced"
                step="06"
                icon={SlidersHorizontal}
                title="Finishing touches"
                hint="Cover, corners, spacing and product details."
                summary={finishingSummary}
                open={openTune === 'design-advanced'}
                onToggle={() => toggleTune('design-advanced')}
              >
                <div className="design-advanced-body">
                  <div className="design-advanced-block">
                    <h3>
                      <ImageIcon size={13} aria-hidden="true" /> Header layout
                    </h3>
                    <div className="design-heroes">
                      {heroes.map((choice) => (
                        <button
                          key={choice.key}
                          type="button"
                          className={`design-hero ${design.hero === choice.key ? 'is-selected' : ''}`}
                          aria-pressed={design.hero === choice.key}
                          title={choice.hint}
                          onClick={() => update({ hero: choice.key })}
                        >
                          <span className={`design-hero-art is-${choice.key}`}>
                            <i />
                            <b />
                          </span>
                          <strong>{choice.label}</strong>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="design-advanced-block">
                    <h3>
                      <Wand2 size={13} aria-hidden="true" /> Cover edge
                    </h3>
                    <div
                      className="design-cover-shapes"
                      role="group"
                      aria-label="Cover edge"
                    >
                      {coverShapeOptions.map((choice) => (
                        <button
                          key={choice.key}
                          type="button"
                          className={`design-cover-shape ${design.coverShape === choice.key ? 'is-selected' : ''}`}
                          aria-pressed={design.coverShape === choice.key}
                          aria-label={`${choice.label}: ${choice.hint}`}
                          title={choice.hint}
                          onClick={() => update({ coverShape: choice.key })}
                        >
                          <span
                            className="design-cover-shape-art"
                            aria-hidden="true"
                          >
                            <CoverEdge shape={choice.key} />
                          </span>
                          <strong>{choice.label}</strong>
                        </button>
                      ))}
                    </div>
                    <div className="design-layout-more">
                      <button
                        type="button"
                        className="design-show-all"
                        onClick={() =>
                          setShowAllCoverShapes((current) => !current)
                        }
                      >
                        {showAllCoverShapes
                          ? 'Show fewer cover edges'
                          : `Show all ${coverStyles.length} cover edges`}
                      </button>
                    </div>
                  </div>

                  <div className="design-advanced-block">
                    <h3>
                      <Ruler size={13} aria-hidden="true" /> Spacing & corners
                    </h3>
                    <div className="design-control-grid">
                      <div className="design-control">
                        <strong>Corners</strong>
                        <div className="design-shapes">
                          {shapes.map((choice) => (
                            <button
                              key={choice.key}
                              type="button"
                              className={`design-shape ${design.shape === choice.key ? 'is-selected' : ''}`}
                              aria-pressed={design.shape === choice.key}
                              onClick={() => update({ shape: choice.key })}
                              title={choice.note}
                            >
                              <i style={{ borderRadius: choice.radius }} />
                              {choice.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="design-control">
                        <strong>Spacing</strong>
                        <div className="design-shapes">
                          {densities.map((choice) => (
                            <button
                              key={choice.key}
                              type="button"
                              className={`design-shape ${design.density === choice.key ? 'is-selected' : ''}`}
                              aria-pressed={design.density === choice.key}
                              onClick={() => update({ density: choice.key })}
                              title={choice.note}
                            >
                              <i className={`design-density ${choice.key}`} />
                              {choice.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="design-advanced-block">
                    <h3>
                      <Eye size={13} aria-hidden="true" /> Product details
                    </h3>
                    <div className="design-toggles">
                      <label className="panel-toggle">
                        <input
                          type="checkbox"
                          checked={design.showProductImages}
                          onChange={(event) =>
                            update({ showProductImages: event.target.checked })
                          }
                        />
                        Show product photos
                      </label>
                      <label className="panel-toggle">
                        <input
                          type="checkbox"
                          checked={design.showProductDescriptions}
                          onChange={(event) =>
                            update({
                              showProductDescriptions: event.target.checked,
                            })
                          }
                        />
                        Show product descriptions
                      </label>
                    </div>
                  </div>
                </div>
              </TunePanel>
            </>
          )}

          {error && <Notice error>{error}</Notice>}
          {notice && <Notice>{notice}</Notice>}
        </div>

        <aside className="design-studio-preview">
          <div className="design-preview-head">
            <p className="panel-eyebrow">LIVE PREVIEW</p>
            <button
              type="button"
              className="design-preview-expand"
              onClick={() => openPreview()}
              title="Open the full live preview"
              aria-label="Open the full live preview"
            >
              <Maximize2 size={14} aria-hidden="true" /> Open
            </button>
          </div>
          <div className="design-preview-frame">
            <Suspense
              fallback={
                <p className="design-preview-loading">Building your preview…</p>
              }
            >
              <DesignPreviewStage
                store={previewStore}
                design={design}
                compact
                categories={previewCategories}
              />
            </Suspense>
          </div>
          <button
            type="button"
            className="panel-secondary design-preview-button"
            onClick={() => openPreview()}
          >
            <Eye size={15} aria-hidden="true" /> Open live preview
          </button>
          <p className="design-preview-caption">
            <Wand2 size={13} aria-hidden="true" />
            <span>
              {postLayoutInfo[design.postsLayout].label} posts ·{' '}
              {rhythmSummary(design)}. Sample content, your real design — open
              the preview before saving.
            </span>
          </p>
          <div className="panel-save-bar design-save-bar">
            <span>
              {dirty ? 'You have unsaved changes' : 'Everything is up to date'}
            </span>
            <div className="design-save-actions">
              <button
                type="button"
                className="panel-secondary"
                onClick={undo}
                disabled={!dirty || busy}
              >
                <Undo2 size={15} /> Undo
              </button>
              <button
                type="button"
                className="panel-primary"
                onClick={() => void save()}
                disabled={!dirty || busy}
              >
                {busy ? 'Saving…' : 'Save design'}
              </button>
            </div>
          </div>
          {fineTune && savedDesignExists && (
            <button
              type="button"
              className="design-remove"
              onClick={() => void removeDesign()}
              disabled={busy}
            >
              Remove custom design
            </button>
          )}
        </aside>
      </div>
      {previewOpen && (
        <Suspense
          fallback={
            <div className="design-preview-wait" role="status">
              Opening your live preview…
            </div>
          }
        >
          <DesignPreviewDialog
            store={previewStore}
            design={design}
            categories={previewCategories}
            dirty={dirty}
            busy={busy}
            error={error}
            onClose={() => setPreviewOpen(false)}
            onSave={() => void save()}
          />
        </Suspense>
      )}
      {dirty && (
        <div
          className="design-mobile-save"
          role="region"
          aria-label="Unsaved design changes"
        >
          <span>Unsaved changes</span>
          <button
            type="button"
            className="panel-secondary design-mobile-preview"
            onClick={() => openPreview()}
            aria-label="Open the live preview"
            title="Open the live preview"
          >
            <Eye size={15} aria-hidden="true" /> Preview
          </button>
          <button
            type="button"
            className="panel-secondary"
            onClick={undo}
            disabled={busy}
          >
            Undo
          </button>
          <button
            type="button"
            className="panel-primary"
            onClick={() => void save()}
            disabled={busy}
          >
            {busy ? 'Saving…' : 'Save'}
          </button>
        </div>
      )}
    </>
  );
}

export function StoreDesignStudio() {
  const { store } = useOwner();
  if (!store) return null;
  return <DesignStudio key={store.id} store={store} />;
}

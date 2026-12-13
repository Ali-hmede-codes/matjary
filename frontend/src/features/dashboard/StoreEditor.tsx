import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlignLeft,
  ArrowUpRight,
  Check,
  Coffee,
  ImagePlus,
  MapPin,
  Palette,
  Settings2,
  Share2,
  Sparkles,
  Store as StoreIcon,
  Tags,
} from 'lucide-react';
import { getJson, type ShopCategoryCatalog } from '../../lib/api';
import {
  resolveStoreUploadTarget,
  storeMediaUrl,
  storePath,
  storePresentation,
  storeStatusLabel,
} from '../../lib/storefront';
import {
  isGoogleMapsUrl,
  timeInputToMinutes,
  weekDays,
} from '../../lib/branches';
import { mutate, panelError } from '../shared/panel-api';
import { Notice, PageTitle, useUnsaved } from '../shared/PanelUI';
import {
  SettingsGroup,
  SettingsJump,
  SettingsSection,
} from '../shared/SettingsSections';
import { MediaUpload } from '../shared/MediaUpload';
import { SocialIcon, socialNetworks } from '../../components/SocialIcon';
import { TrialOffer, useOwner, type OwnerStore } from './OwnerPanel';
import { StoreLifecycleControls } from './StoreManager';
import {
  StoreBranchesEditor,
  branchPayload,
  branchWhatsAppDigits,
  emptyBranchDraft,
  toBranchDraft,
  type BranchDraft,
} from './StoreBranchesEditor';

const presets = [
  ['Forest', '#254e40'],
  ['Terracotta', '#994a2c'],
  ['Ocean', '#176b87'],
  ['Indigo', '#4c4c9d'],
  ['Rose', '#a13d63'],
  ['Charcoal', '#30363b'],
] as const;

const socialHosts: Record<string, string> = {
  instagram: 'instagram.com',
  facebook: 'facebook.com',
  twitter: 'x.com',
  tiktok: 'tiktok.com',
  youtube: 'youtube.com',
  telegram: 't.me',
};

function initialSocials(store?: OwnerStore): Record<string, string> {
  const saved = store?.socialMediaLinks ?? {};
  return Object.fromEntries(
    socialNetworks.map(({ network }) => [
      network,
      typeof saved[network] === 'string' ? saved[network] : '',
    ]),
  );
}

function legacyBranch(store: OwnerStore): BranchDraft | undefined {
  const location = store.location;
  if (!location) return undefined;
  const whatsapp = store.socialMediaLinks?.whatsapp?.replace(/\D/gu, '') ?? '';
  const draft = toBranchDraft({
    id: '',
    name:
      location.locationName ||
      location.city ||
      location.address ||
      'Main location',
    address: location.address ?? null,
    city: location.city ?? null,
    country: location.country ?? null,
    postalCode: null,
    latitude: location.latitude ?? null,
    longitude: location.longitude ?? null,
    phone: location.phone ?? null,
    whatsapp: /^\d{7,15}$/u.test(whatsapp) ? whatsapp : null,
    openingHours: location.openingHours ?? null,
    isPrimary: true,
  });
  return { ...draft, key: 'legacy-branch' };
}

function initialBranches(store?: OwnerStore): BranchDraft[] {
  if (store?.branches?.length) return store.branches.map(toBranchDraft);
  const legacy = store ? legacyBranch(store) : undefined;
  if (legacy) return [legacy];
  // New shops start with one friendly draft; existing shops can add branches.
  return store ? [] : [emptyBranchDraft(true)];
}

function normalizeSocialUrl(network: string, raw: string): string | undefined {
  const value = raw.trim();
  if (!value) return undefined;
  if (network === 'whatsapp' && /^[+\d\s().-]+$/u.test(value)) {
    const digits = value.replace(/\D/gu, '');
    return /^\d{7,15}$/u.test(digits) ? `https://wa.me/${digits}` : undefined;
  }
  if (/^https?:\/\//iu.test(value)) return value;
  if (network === 'website' || value.includes('.'))
    return `https://${value.replace(/^\/+/u, '')}`;
  const host = socialHosts[network];
  if (!host) return undefined;
  const handle = value.replace(/^@/u, '').replace(/^\/+/u, '');
  return handle ? `https://${host}/${handle}` : undefined;
}

export function StoreEditor({ store }: { store?: OwnerStore }) {
  const { summary, savedStore } = useOwner();
  const navigate = useNavigate();
  const [name, setName] = useState(store?.name || '');
  const [type, setType] = useState<'ecommerce' | 'restaurant_menu'>(
    store?.storeType || 'ecommerce',
  );
  const [businessCategory, setBusinessCategory] = useState(
    store?.businessCategory || '',
  );
  const [catalog, setCatalog] = useState<ShopCategoryCatalog | null>(null);
  const [catalogError, setCatalogError] = useState('');
  const [catalogAttempt, setCatalogAttempt] = useState(0);
  const [color, setColor] = useState(store?.brandColor || '#254e40');
  const [description, setDescription] = useState(store?.description || '');
  const [logo, setLogo] = useState(store?.logoKey || '');
  const [banner, setBanner] = useState(store?.bannerKey || '');
  const [carousel, setCarousel] = useState<string[]>(
    store?.carouselImageKeys ?? [],
  );
  const [socials, setSocials] = useState<Record<string, string>>(() =>
    initialSocials(store),
  );
  const [branches, setBranches] = useState<BranchDraft[]>(() =>
    initialBranches(store),
  );
  // A shop needs an id before media can be negotiated. Choosing the first
  // logo or cover creates the shop under the owner lock, so the creation
  // screen can offer pictures without leaving an empty shop behind for a form
  // that was never submitted.
  const [created, setCreated] = useState<OwnerStore | null>(null);
  const createdRef = useRef<OwnerStore | null>(null);
  const creating = useRef<Promise<string> | null>(null);
  const [busy, setBusy] = useState(false);
  const [lifecycleBusy, setLifecycleBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const branchDrafts = branches.filter(
    (branch) =>
      branch.name.trim() ||
      branch.address.trim() ||
      branch.city.trim() ||
      branch.phone.trim() ||
      branch.whatsapp.trim() ||
      branch.googleMapsUrl.trim() ||
      branch.latitude !== null ||
      branch.longitude !== null,
  );

  // The catalog is static and public, so the editor can load it before the
  // owner has saved anything (a new shop has no id yet).
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setCatalogError('');
    getJson<ShopCategoryCatalog>('stores/categories', controller.signal)
      .then((data) => {
        if (active) setCatalog(data);
      })
      .catch(() => {
        if (active)
          setCatalogError(
            'Shop types could not load. Check your connection and try again.',
          );
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [catalogAttempt]);
  // Once a picture created the shop, the same form keeps saving as an edit.
  const existing = store ?? created;
  const snapshot = JSON.stringify({
    name,
    type,
    businessCategory,
    color,
    description,
    logo,
    banner,
    carousel,
    socials,
    branches: branchDrafts.map((branch) => branchPayload(branch)),
  });
  const [baseline, setBaseline] = useState(snapshot);
  const dirty = snapshot !== baseline;
  useUnsaved(dirty || uploading || processing);
  const presentation = storePresentation({
    storeType: type,
    brandColor: color,
  });
  const socialEntries = socialNetworks.map((entry) => ({
    ...entry,
    value: socials[entry.network] ?? '',
  }));
  const sectionName = type === 'restaurant_menu' ? 'Menu' : 'Products';
  // The shop id is only needed to negotiate media, so pictures wait for the
  // two fields the API needs to create it.
  const readyForMedia = Boolean(name.trim() && businessCategory);

  async function createShop(): Promise<string> {
    const cleanName = name.trim();
    if (!cleanName || !businessCategory) throw new Error('shop-name-required');
    const request = (async () => {
      const saved = await mutate<OwnerStore>('stores', {
        name: cleanName,
        storeType: type,
        businessCategory,
        brandColor: color,
        description: description.trim() || null,
      });
      createdRef.current = saved;
      setCreated(saved);
      await savedStore(saved);
      return saved.id;
    })();
    creating.current = request;
    try {
      return await request;
    } finally {
      creating.current = null;
    }
  }

  // Existing-shop edits and new-shop uploads must resolve to the same target
  // as Save; only a genuinely new shop may reserve a plan slot.
  function ensureShop(): string | Promise<string> {
    return resolveStoreUploadTarget(
      store,
      createdRef.current,
      creating.current,
      createShop,
    );
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (busy || lifecycleBusy || uploading || processing || creating.current)
      return;
    if (!name.trim()) {
      setError('Please enter a store name.');
      return;
    }
    if (!businessCategory) {
      setError('Choose the business category that fits your shop.');
      return;
    }
    for (const [index, branch] of branchDrafts.entries()) {
      if (!branch.name.trim()) {
        setError(`Branch ${index + 1} needs a name.`);
        return;
      }
      if (
        branch.whatsapp.trim() &&
        (!/^[+\d\s().-]+$/u.test(branch.whatsapp.trim()) ||
          !/^\d{7,15}$/u.test(branchWhatsAppDigits(branch.whatsapp)))
      ) {
        setError(
          `Branch ${index + 1}: add a WhatsApp number with its country code, or leave it empty.`,
        );
        return;
      }
      if (
        branch.phone.trim() &&
        !/^[+\d\s().-]{7,30}$/u.test(branch.phone.trim())
      ) {
        setError(`Branch ${index + 1}: check the phone number.`);
        return;
      }
      const mapsLink = branch.googleMapsUrl.trim();
      if (mapsLink && !isGoogleMapsUrl(mapsLink)) {
        setError(
          `Branch ${index + 1}: enter a valid Google Maps link, or clear it.`,
        );
        return;
      }
      if (
        mapsLink &&
        branch.latitude === null &&
        !branch.address.trim() &&
        !branch.city.trim()
      ) {
        setError(
          `Branch ${index + 1}: use the Google Maps link to set the pin, or add the address.`,
        );
        return;
      }
      for (const day of weekDays) {
        const hours = branch.hours[day.key];
        if (
          hours.open &&
          (timeInputToMinutes(hours.from) === null ||
            timeInputToMinutes(hours.to) === null)
        ) {
          setError(
            `Branch ${index + 1}: add valid ${day.label.toLowerCase()} hours, or mark the day closed.`,
          );
          return;
        }
      }
    }
    const socialMediaLinks: Record<string, string> = {};
    for (const entry of socialEntries) {
      const href = normalizeSocialUrl(entry.network, entry.value);
      if (entry.value.trim() && !href) {
        setError(`Enter a valid link for ${entry.label}.`);
        return;
      }
      if (href) socialMediaLinks[entry.network] = href;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const branchBodies = branchDrafts.map((branch) => branchPayload(branch));
      const target = store ?? createdRef.current;
      const body = {
        name: name.trim(),
        storeType: type,
        businessCategory,
        brandColor: color,
        description: description.trim() || null,
        socialMediaLinks,
        ...(target
          ? {
              logoKey: logo || null,
              bannerKey: banner || null,
              carouselImageKeys: carousel.length ? carousel : null,
            }
          : {}),
        ...(target || branchBodies.length ? { branches: branchBodies } : {}),
      };
      const updated = await mutate<OwnerStore>(
        target ? `stores/${encodeURIComponent(target.slug)}` : 'stores',
        body,
        target ? 'PATCH' : 'POST',
      );
      setBaseline(snapshot);
      await savedStore(updated);
      setNotice('Your store has been saved.');
      if (!store) navigate('/dashboard/store', { replace: true });
    } catch (e) {
      setError(panelError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageTitle
        eyebrow={existing ? 'YOUR STORE' : 'A SIMPLE FIRST STEP'}
        title={existing ? 'Make it feel like you.' : "Let's open your store."}
        description={
          existing
            ? 'A few thoughtful touches. A space that is entirely yours.'
            : 'Pick a name, a type and a face. Your logo and cover can go up right away.'
        }
        action={
          existing &&
          existing.status === 'active' && (
            <Link className="panel-secondary" to={storePath(existing.slug)}>
              View store <ArrowUpRight size={16} />
            </Link>
          )
        }
      />
      {!store && <TrialOffer />}
      {store && (
        <section className="panel-card store-lifecycle-panel">
          <div className="store-lifecycle-actions">
            <strong>Store status</strong>
            <span className="panel-pill">{storeStatusLabel[store.status]}</span>
            <Link to="/dashboard/stores">All my stores</Link>
          </div>
          {store.status !== 'active' && (
            <p className="panel-muted">
              Hidden from visitors. Your edits stay private until you turn this
              store on.
            </p>
          )}
          <StoreLifecycleControls
            store={store}
            disabled={busy || uploading || processing}
            dirty={dirty}
            onBusyChange={setLifecycleBusy}
          />
        </section>
      )}
      <form onSubmit={(e) => void save(e)} className="panel-editor-layout">
        <div className="store-editor-main">
          <SettingsJump
            label="Jump to a setting"
            items={[
              { id: 'store-basics', label: 'Basics', icon: StoreIcon },
              { id: 'store-category', label: 'Category', icon: Tags },
              { id: 'store-brand', label: 'Colour', icon: Palette },
              { id: 'store-media', label: 'Logo & cover', icon: ImagePlus },
              { id: 'store-about', label: 'About', icon: AlignLeft },
              { id: 'store-branches', label: 'Branches', icon: MapPin },
              { id: 'store-socials', label: 'Social links', icon: Share2 },
            ]}
          />
          <fieldset
            className="panel-form store-editor-fields"
            disabled={busy || lifecycleBusy}
          >
            <SettingsGroup
              icon={Sparkles}
              title="The essentials"
              hint="The name and the category shoppers use to find you."
            />
            <SettingsSection
              id="store-basics"
              icon={StoreIcon}
              title="Store name and type"
              hint="What you are called on the platform, and how your shop should look."
            >
              <label>
                Store name
                <input
                  required
                  maxLength={200}
                  value={name}
                  placeholder="e.g. Olive & Oak"
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="organization"
                />
              </label>
              <fieldset>
                <legend>How should your shop look?</legend>
                <div className="panel-type-options">
                  {(
                    [
                      [
                        'ecommerce',
                        'Shop',
                        'Products, collections, and great finds.',
                      ],
                      [
                        'restaurant_menu',
                        'Restaurant / café',
                        'A delicious menu, easy to explore.',
                      ],
                    ] as const
                  ).map(([value, title, text]) => (
                    <label
                      className={`panel-choice ${type === value ? 'selected' : ''}`}
                      key={value}
                    >
                      <input
                        type="radio"
                        name="store-type"
                        value={value}
                        checked={type === value}
                        onChange={() => setType(value)}
                      />
                      {value === 'ecommerce' ? <StoreIcon /> : <Coffee />}
                      <strong>{title}</strong>
                      <span>{text}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </SettingsSection>
            <SettingsSection
              id="store-category"
              icon={Tags}
              title="Business category"
              hint="Your business category powers the shop-type filters and the “For you” ranking. You can change it anytime."
            >
              {catalogError ? (
                <Notice error>
                  {catalogError}{' '}
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setCatalogAttempt((attempt) => attempt + 1)}
                  >
                    Retry
                  </button>
                </Notice>
              ) : (
                <label>
                  Business category
                  <select
                    required
                    value={businessCategory}
                    disabled={!catalog}
                    onChange={(event) =>
                      setBusinessCategory(event.target.value)
                    }
                  >
                    <option value="">
                      {catalog ? 'Choose a category…' : 'Loading categories…'}
                    </option>
                    {catalog?.groups.map((group) => (
                      <optgroup key={group.slug} label={group.label}>
                        {catalog.categories
                          .filter((category) => category.group === group.slug)
                          .map((category) => (
                            <option key={category.slug} value={category.slug}>
                              {category.label}
                            </option>
                          ))}
                      </optgroup>
                    ))}
                  </select>
                </label>
              )}
            </SettingsSection>
            <SettingsGroup
              icon={Palette}
              title="Brand and look"
              hint="One colour, a logo and a cover photo are enough to feel like you."
            />
            <SettingsSection
              id="store-brand"
              icon={Palette}
              title="Your signature color"
              hint="Pick a palette. We take care of readable text and matching accents."
            >
              <div className="panel-swatches">
                {presets.map(([label, value]) => (
                  <button
                    type="button"
                    key={value}
                    title={label}
                    aria-label={`${label} color`}
                    aria-pressed={color === value}
                    onClick={() => setColor(value)}
                  >
                    <span style={{ backgroundColor: value }}>
                      {color === value && <Check size={19} color="white" />}
                    </span>
                    {label}
                  </button>
                ))}
              </div>
              <label className="panel-color-picker">
                Or choose your own
                <input
                  type="color"
                  value={color.length === 7 ? color : '#254e40'}
                  onChange={(e) => setColor(e.target.value)}
                />
              </label>
              <p className="panel-muted">
                Want layouts, type and a style for each menu section?{' '}
                <Link to="/dashboard/design">Open shop design</Link>.
              </p>
            </SettingsSection>
            <SettingsSection
              id="store-media"
              icon={ImagePlus}
              title="Give your store a face"
              hint="Optional. Add a logo, a cover photo and up to three carousel pictures."
            >
              {created && !store && (
                <Notice>
                  <strong className="notranslate">{created.name}</strong> is
                  saved. Your pictures upload straight to it — press Save
                  changes when you’re done.
                </Notice>
              )}
              {!existing && !readyForMedia && (
                <p className="panel-muted">
                  Add a store name and business category first — then choose
                  your logo, cover and carousel photos here.
                </p>
              )}
              <MediaUpload
                targetId={ensureShop}
                purpose="store_logo"
                label="Store logo"
                keys={logo ? [logo] : []}
                onChange={(keys) => setLogo(keys[0] || '')}
                onBusy={setUploading}
                onPending={setProcessing}
                disabled={
                  busy ||
                  lifecycleBusy ||
                  uploading ||
                  processing ||
                  (!existing && !readyForMedia)
                }
                maxImageBytes={
                  typeof summary.limits.maxImageSizeBytes === 'number'
                    ? summary.limits.maxImageSizeBytes
                    : undefined
                }
              />
              <MediaUpload
                targetId={ensureShop}
                purpose="store_banner"
                label="Cover photo"
                keys={banner ? [banner] : []}
                onChange={(keys) => setBanner(keys[0] || '')}
                onBusy={setUploading}
                onPending={setProcessing}
                disabled={
                  busy ||
                  lifecycleBusy ||
                  uploading ||
                  processing ||
                  (!existing && !readyForMedia)
                }
                maxImageBytes={
                  typeof summary.limits.maxImageSizeBytes === 'number'
                    ? summary.limits.maxImageSizeBytes
                    : undefined
                }
              />
              <MediaUpload
                targetId={ensureShop}
                purpose="store_carousel"
                label="Shop carousel"
                keys={carousel}
                onChange={setCarousel}
                maxItems={3}
                onBusy={setUploading}
                onPending={setProcessing}
                disabled={
                  busy ||
                  lifecycleBusy ||
                  uploading ||
                  processing ||
                  (!existing && !readyForMedia)
                }
                maxImageBytes={
                  typeof summary.limits.maxImageSizeBytes === 'number'
                    ? summary.limits.maxImageSizeBytes
                    : undefined
                }
              />
              <p className="panel-muted">
                Up to three photos. They become a slideshow under your shop
                header, in the order you add them.
              </p>
            </SettingsSection>
            <SettingsGroup
              icon={AlignLeft}
              title="Store details"
              hint="The story, the places and the links shown on your shop page."
            />
            <SettingsSection
              id="store-about"
              icon={AlignLeft}
              title="About your store"
              hint="What makes your business special? This text opens your shop page."
              className="panel-optional store-description-card"
            >
              <label>
                A little about your store
                <textarea
                  maxLength={3000}
                  rows={3}
                  value={description}
                  placeholder="What makes your business special?"
                  onChange={(e) => setDescription(e.target.value)}
                />
              </label>
            </SettingsSection>
            {existing && (
              <SettingsSection
                id="store-checkout"
                icon={Settings2}
                title="Checkout, prices and sections"
                hint={`Shopping cart, WhatsApp checkout, Lebanese pound prices and the Posts / ${sectionName} switches live together in Shop settings.`}
                className="panel-optional store-settings-card"
              >
                <Link className="panel-secondary" to="/dashboard/settings">
                  <Settings2 size={16} /> Open shop settings
                </Link>
              </SettingsSection>
            )}
            <StoreBranchesEditor
              branches={branches}
              onChange={setBranches}
              disabled={busy || lifecycleBusy || uploading || processing}
            />
            <SettingsSection
              id="store-socials"
              icon={Share2}
              title="Social links"
              hint="These icons appear on your shop page. Use full links or just your handle."
              className="store-socials-card"
              action={
                <div className="store-socials-preview" aria-hidden="true">
                  {socialEntries
                    .filter((entry) => entry.value.trim())
                    .map((entry) => (
                      <span key={entry.network} title={entry.label}>
                        <SocialIcon network={entry.network} size={16} />
                      </span>
                    ))}
                </div>
              }
            >
              <div className="store-socials-fields">
                {socialEntries.map((entry) => (
                  <label key={entry.network}>
                    <span>
                      <SocialIcon network={entry.network} size={15} />
                      {entry.label}
                    </span>
                    <input
                      type="text"
                      value={entry.value}
                      placeholder={entry.placeholder}
                      inputMode={entry.network === 'whatsapp' ? 'tel' : 'url'}
                      autoComplete="url"
                      onChange={(event) =>
                        setSocials((current) => ({
                          ...current,
                          [entry.network]: event.target.value,
                        }))
                      }
                    />
                  </label>
                ))}
              </div>
              <p className="panel-muted store-socials-hint">
                <MapPin size={14} /> Tip: if no branch has a WhatsApp number,
                the order WhatsApp link here receives checkout messages.
              </p>
            </SettingsSection>
            {error && <Notice error>{error}</Notice>}
            {notice && <Notice>{notice}</Notice>}
            <div className="panel-save-bar">
              <span>
                {uploading
                  ? 'Finishing your upload…'
                  : dirty
                    ? 'You have unsaved changes'
                    : existing
                      ? 'Everything is up to date'
                      : 'You can add branches and social links anytime'}
              </span>
              <button
                className="panel-primary"
                disabled={
                  busy ||
                  uploading ||
                  processing ||
                  (existing ? !dirty : !name.trim() || !businessCategory)
                }
              >
                {busy
                  ? 'Saving…'
                  : existing
                    ? 'Save changes'
                    : 'Create my store'}
              </button>
            </div>
          </fieldset>
        </div>
        <aside className="panel-live-preview">
          <p className="panel-eyebrow">LIVE PREVIEW</p>
          <div
            className="panel-shop-preview"
            style={presentation.theme as CSSProperties}
          >
            <div className="panel-preview-cover">
              {banner ? (
                <img src={storeMediaUrl(banner)} alt="Cover preview" />
              ) : (
                <span>Welcome to something special.</span>
              )}
            </div>
            <div className="panel-preview-body">
              <div className="panel-preview-logo">
                {logo ? (
                  <img src={storeMediaUrl(logo)} alt="Logo preview" />
                ) : (
                  name.slice(0, 1) || 'M'
                )}
              </div>
              <small>{presentation.label}</small>
              <h2>{name || 'Your store name'}</h2>
              <p>{description || 'A little home for what you do best.'}</p>
              {branchDrafts.length > 0 && (
                <span className="panel-preview-branches">
                  <MapPin size={12} />
                  {branchDrafts.length}{' '}
                  {branchDrafts.length === 1 ? 'branch' : 'branches'}
                </span>
              )}
              <span className="panel-preview-button">
                {presentation.catalogAction}
              </span>
              <div className="panel-preview-products">
                <div />
                <div />
                <div />
              </div>
            </div>
          </div>
          <p className="panel-muted">
            Your store, your style. This preview uses the same colors as your
            live storefront.
          </p>
        </aside>
      </form>
    </>
  );
}

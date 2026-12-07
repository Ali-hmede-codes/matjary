import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  ChevronRight,
  Clock3,
  Crosshair,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  X,
} from 'lucide-react';
import type { Store, StoreBranch } from '../lib/api';
import {
  branchAddress,
  branchDirectionsUrl,
  branchDistance,
  branchHoursEntries,
  branchMap,
  branchOpenState,
  branchPhoneHref,
  branchStreetViewUrl,
  branchWhatsAppHref,
  dayKeyFor,
  formatDistance,
  hoursLabel,
  primaryBranch,
  sortBranchesByDistance,
  storeBranches,
} from '../lib/branches';

interface VisitorPosition {
  latitude: number;
  longitude: number;
}

// The dialog switches from a split desktop layout to one pane at exactly this
// width, so the scripted parts (the back button, the jump to the nearest
// branch) use the same breakpoint as the stylesheet.
const NARROW_VIEWPORT = '(max-width: 860px)';

function narrowViewport() {
  return window.matchMedia(NARROW_VIEWPORT).matches;
}

function BranchOpenPill({ branch }: { branch: StoreBranch }) {
  const state = branchOpenState(branch.openingHours);
  if (!state) return null;
  return (
    <span
      className={`shop-branch-state ${state.open ? 'is-open' : 'is-closed'}`}
      title={state.label}
    >
      <span className="shop-state-dot" aria-hidden="true" />
      <span className="shop-branch-state-copy">
        <strong>{state.open ? 'Open now' : 'Closed'}</strong>
        {state.detail && <small>{state.detail}</small>}
      </span>
    </span>
  );
}

function BranchRow({
  branch,
  active,
  nearest,
  distance,
  onSelect,
}: {
  branch: StoreBranch;
  active: boolean;
  nearest: boolean;
  distance: number | undefined;
  onSelect: () => void;
}) {
  const address = branchAddress(branch);
  return (
    <li>
      <button
        type="button"
        className={`shop-branch-row ${active ? 'is-active' : ''} ${
          nearest ? 'is-nearest' : ''
        }`}
        aria-pressed={active}
        onClick={onSelect}
      >
        <span className="shop-branch-row-body">
          <span className="shop-branch-row-title">
            <strong className="notranslate" dir="auto">
              {branch.name}
            </strong>
            {branch.isPrimary && (
              <span className="shop-branch-main">
                <Check size={10} aria-hidden="true" /> Main
              </span>
            )}
          </span>
          <span className="shop-branch-row-address">
            <MapPin size={12} aria-hidden="true" />
            {address ? (
              <span className="notranslate" dir="auto">
                {address}
              </span>
            ) : (
              <span>Ask the shop for the exact address.</span>
            )}
          </span>
          <span className="shop-branch-row-meta">
            <BranchOpenPill branch={branch} />
            {nearest && (
              <span className="shop-branch-nearest">
                <Crosshair size={11} aria-hidden="true" /> Nearest
              </span>
            )}
            {distance !== undefined && (
              <span className="shop-branch-distance">
                <Navigation size={11} aria-hidden="true" />
                {formatDistance(distance)}
              </span>
            )}
          </span>
        </span>
        <ChevronRight
          className="shop-branch-row-arrow"
          size={16}
          aria-hidden="true"
        />
      </button>
    </li>
  );
}

function BranchHours({ branch }: { branch: StoreBranch }) {
  const entries = branchHoursEntries(branch.openingHours);
  if (!entries.some((entry) => entry.value)) return null;
  const today = dayKeyFor(new Date());
  return (
    <section className="shop-branch-hours" aria-label="Opening hours">
      <h4>
        <Clock3 size={14} aria-hidden="true" />
        Opening hours
      </h4>
      <dl>
        {entries.map((entry) => (
          <div
            className={entry.key === today ? 'is-today' : undefined}
            key={entry.key}
          >
            <dt>
              {entry.label}
              {entry.key === today && <span>Today</span>}
            </dt>
            <dd>{hoursLabel(entry.value)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function BranchDetail({
  storeName,
  branch,
  position,
  nearest,
  single,
  titleRef,
}: {
  storeName: string;
  branch: StoreBranch;
  position: VisitorPosition | null;
  nearest: boolean;
  single: boolean;
  titleRef: RefObject<HTMLHeadingElement | null>;
}) {
  const address = branchAddress(branch);
  const phone = branchPhoneHref(branch);
  const whatsapp = branchWhatsAppHref(branch);
  const directions = branchDirectionsUrl(branch);
  const streetView = branchStreetViewUrl(branch);
  const map = branchMap(branch);
  const distance = position ? branchDistance(branch, position) : undefined;
  const today = branchHoursEntries(branch.openingHours).find(
    (entry) => entry.key === dayKeyFor(new Date()),
  );

  return (
    <article className="shop-branch-sheet">
      <header className="shop-branch-detail-head">
        <div className="shop-branch-detail-title">
          <p className="shop-branch-detail-kicker">
            {single ? 'Location' : 'Selected branch'}
          </p>
          <h3 className="notranslate" dir="auto" tabIndex={-1} ref={titleRef}>
            {branch.name}
          </h3>
        </div>
        <div className="shop-branch-chips">
          {branch.isPrimary && (
            <span className="shop-branch-main">
              <Check size={11} aria-hidden="true" /> Main branch
            </span>
          )}
          {nearest && (
            <span className="shop-branch-nearest">
              <Crosshair size={11} aria-hidden="true" /> Nearest to you
            </span>
          )}
          <BranchOpenPill branch={branch} />
          {distance !== undefined && (
            <span className="shop-branch-distance">
              <Navigation size={11} aria-hidden="true" />
              {formatDistance(distance)}
            </span>
          )}
        </div>
      </header>

      <p className="shop-branch-address">
        <MapPin size={15} aria-hidden="true" />
        {address ? (
          <span className="notranslate" dir="auto">
            {address}
          </span>
        ) : (
          <span>Ask the shop for the exact address.</span>
        )}
      </p>

      <div className="shop-branch-actions">
        {directions && (
          <a
            className="shop-branch-action is-primary"
            href={directions}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Navigation size={16} aria-hidden="true" /> Directions
            <ArrowUpRight size={14} aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
        {phone && (
          <a className="shop-branch-action" href={phone}>
            <Phone size={15} aria-hidden="true" /> Call
          </a>
        )}
        {whatsapp && (
          <a
            className="shop-branch-action is-whatsapp"
            href={whatsapp}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={15} aria-hidden="true" /> WhatsApp
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        )}
        {streetView && (
          <a
            className="shop-branch-action"
            href={streetView}
            target="_blank"
            rel="noopener noreferrer"
            title={`Open the street-level camera view for ${branch.name}`}
          >
            <Camera size={15} aria-hidden="true" /> Street view
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        )}
      </div>

      {today?.value && (
        <p className="shop-branch-today">
          <Clock3 size={14} aria-hidden="true" />
          Today: {hoursLabel(today.value)}
        </p>
      )}
      <BranchHours branch={branch} />

      {map && (
        <figure className="shop-branch-map">
          <iframe
            src={map.embedUrl}
            title={`${storeName} — ${branch.name} on OpenStreetMap`}
            loading="lazy"
            referrerPolicy="no-referrer"
            sandbox="allow-scripts allow-same-origin allow-popups"
          />
          <figcaption>
            <span>Map by OpenStreetMap</span>
            <a href={map.externalUrl} target="_blank" rel="noopener noreferrer">
              Open larger map
              <ArrowUpRight size={12} aria-hidden="true" />
            </a>
          </figcaption>
        </figure>
      )}
    </article>
  );
}

/**
 * The branch browser behind the hero's location button. A native <dialog>
 * supplies the focus trap and Escape handling; the layout is a split list and
 * detail on desktop, and a full-screen single pane on phones where choosing a
 * branch slides its details in over the list.
 */
export function ShopBranches({
  store,
  onClose,
}: {
  store: Store;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const detail = useRef<HTMLElement>(null);
  const detailTitle = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const subtitleId = useId();
  const branches = storeBranches(store);
  const [position, setPosition] = useState<VisitorPosition | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState(
    () => primaryBranch(branches)?.id ?? '',
  );
  // A single-location shop has nothing to choose, so a phone opens directly on
  // its details.
  const [mobileDetail, setMobileDetail] = useState(branches.length <= 1);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    const previousOverflow = document.body.style.overflow;
    element.showModal();
    document.body.style.overflow = 'hidden';
    // The title announces the dialog before the focus ring lands anywhere else.
    element
      .querySelector<HTMLElement>('[data-branches-title]')
      ?.focus({ preventScroll: true });
    return () => {
      element.close();
      document.body.style.overflow = previousOverflow;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  const ordered = sortBranchesByDistance(branches, position);
  const selectedBranch =
    ordered.find((branch) => branch.id === selectedBranchId) ?? ordered[0];
  // With a measured position the list is nearest-first, so its head is the
  // branch worth naming. Unmapped branches sort last and never claim it.
  const nearestBranch = position ? ordered[0] : undefined;
  const nearestDistance =
    nearestBranch && position
      ? branchDistance(nearestBranch, position)
      : undefined;
  const nearestBranchId =
    nearestDistance === undefined ? undefined : nearestBranch?.id;
  const mappedBranches = branches.filter((branch) => branchMap(branch)).length;

  // A branch picked after reading another one's hours opens at its own top,
  // not wherever the previous details were scrolled to.
  useEffect(() => {
    detail.current?.scrollTo({ top: 0 });
  }, [selectedBranchId]);

  function focusDetailTitle() {
    // The detail pane paints in the same render as the selection; waiting one
    // frame keeps focus off an element that display:none is about to hide.
    window.requestAnimationFrame(() =>
      detailTitle.current?.focus({ preventScroll: true }),
    );
  }

  function selectBranch(id: string) {
    setSelectedBranchId(id);
    if (!narrowViewport()) return;
    setMobileDetail(true);
    focusDetailTitle();
  }

  function backToList() {
    setMobileDetail(false);
    window.requestAnimationFrame(() =>
      list.current
        ?.querySelector<HTMLElement>('.shop-branch-row.is-active')
        ?.focus({ preventScroll: true }),
    );
  }

  function locate() {
    if (!navigator.geolocation) {
      setGeoError(
        'This browser cannot read your location. You can still call, message, or open directions.',
      );
      return;
    }
    setLocating(true);
    setGeoError('');
    navigator.geolocation.getCurrentPosition(
      (result) => {
        const nextPosition = {
          latitude: result.coords.latitude,
          longitude: result.coords.longitude,
        };
        setPosition(nextPosition);
        const nearest = sortBranchesByDistance(branches, nextPosition)[0];
        if (nearest) {
          setSelectedBranchId(nearest.id);
          if (narrowViewport()) {
            setMobileDetail(true);
            focusDetailTitle();
          }
        }
        setLocating(false);
      },
      (error) => {
        setGeoError(
          error.code === error.PERMISSION_DENIED
            ? 'Location permission was blocked. You can still call, message, or open directions below.'
            : 'We could not read your location. Try again, or open a branch map.',
        );
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 120_000 },
    );
  }

  return (
    <dialog
      ref={dialog}
      className="shop-branches-dialog"
      aria-labelledby={titleId}
      aria-describedby={subtitleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // A backdrop tap targets the dialog itself, not the shell inside it.
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="shop-branches-shell">
        <header className="shop-branches-head">
          <div className="shop-branches-heading">
            <span className="shop-branches-mark" aria-hidden="true">
              <MapPin size={20} />
            </span>
            <div className="shop-branches-titles">
              <p className="shop-branches-eyebrow">Visit &amp; contact</p>
              <h2 id={titleId} tabIndex={-1} data-branches-title>
                {branches.length > 1 ? 'Our branches' : 'Plan your visit'}
              </h2>
              <p className="shop-branches-sub" id={subtitleId}>
                <span className="notranslate" dir="auto">
                  {store.name}
                </span>
                {branches.length > 0 && (
                  <>
                    <span aria-hidden="true"> · </span>
                    {branches.length}{' '}
                    {branches.length === 1 ? 'location' : 'locations'}
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="shop-branches-toolbar">
            {mappedBranches > 0 && (
              <button
                type="button"
                className="shop-branches-near"
                onClick={locate}
                disabled={locating}
                aria-busy={locating}
              >
                {locating ? (
                  <LoaderCircle className="spin" size={17} aria-hidden="true" />
                ) : (
                  <Crosshair size={17} aria-hidden="true" />
                )}
                {locating
                  ? 'Finding you…'
                  : position
                    ? 'Update my location'
                    : 'Find nearest branch'}
              </button>
            )}
          </div>
          <button
            type="button"
            className="shop-branches-close"
            aria-label="Close branches"
            title="Close"
            onClick={onClose}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </header>

        {geoError && (
          <p className="shop-branches-notice is-error" role="status">
            {geoError}
          </p>
        )}
        {nearestBranch && nearestDistance !== undefined && (
          <p className="shop-branches-notice is-nearest" role="status">
            <Crosshair size={15} aria-hidden="true" />
            <span>
              Nearest branch:{' '}
              <strong className="notranslate">{nearestBranch.name}</strong>
              <span aria-hidden="true"> · </span>
              {formatDistance(nearestDistance)}
            </span>
          </p>
        )}

        {branches.length > 0 ? (
          <div
            className={`shop-branches-body ${mobileDetail ? 'is-detail' : ''} ${
              branches.length === 1 ? 'is-single' : ''
            }`}
          >
            <div className="shop-branches-list">
              <p className="shop-branches-list-head">
                <span>
                  <MapPin size={13} aria-hidden="true" /> Choose a branch
                </span>
                {position && (
                  <span className="shop-geo-chip">
                    <Navigation size={12} aria-hidden="true" /> Nearest first
                  </span>
                )}
              </p>
              <ul className="shop-branch-list" ref={list}>
                {ordered.map((branch) => (
                  <BranchRow
                    key={branch.id}
                    branch={branch}
                    active={branch.id === selectedBranch?.id}
                    nearest={branch.id === nearestBranchId}
                    distance={
                      position ? branchDistance(branch, position) : undefined
                    }
                    onSelect={() => selectBranch(branch.id)}
                  />
                ))}
              </ul>
            </div>
            {selectedBranch && (
              <section
                ref={detail}
                className="shop-branch-detail"
                aria-label={`${selectedBranch.name} details`}
              >
                {branches.length > 1 && (
                  <button
                    type="button"
                    className="shop-branch-back"
                    onClick={backToList}
                  >
                    <ArrowLeft size={16} aria-hidden="true" /> All branches
                  </button>
                )}
                <BranchDetail
                  storeName={store.name}
                  branch={selectedBranch}
                  position={position}
                  nearest={selectedBranch.id === nearestBranchId}
                  single={branches.length === 1}
                  titleRef={detailTitle}
                />
              </section>
            )}
          </div>
        ) : (
          <div className="shop-branches-empty">
            <span className="shop-branches-empty-mark" aria-hidden="true">
              <MapPin size={26} />
            </span>
            <h3>Contact details are on their way.</h3>
            <p>
              This shop hasn’t published a branch yet. Check back soon, or reach
              out through its social links.
            </p>
            <button type="button" className="primary-button" onClick={onClose}>
              Close
            </button>
          </div>
        )}

        <footer className="shop-branches-foot">
          <span>{mappedBranches > 0 ? 'Maps by OpenStreetMap' : ''}</span>
          <button
            type="button"
            className="text-button shop-branches-foot-close"
            onClick={onClose}
          >
            <X size={14} aria-hidden="true" /> Close
          </button>
        </footer>
      </div>
    </dialog>
  );
}

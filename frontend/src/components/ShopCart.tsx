import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  LoaderCircle,
  MapPin,
  MessageCircle,
  Minus,
  Package,
  Plus,
  ShoppingCart,
  Trash2,
  X,
} from 'lucide-react';
import { assetUrl, type Product, type Store } from '../lib/api';
import {
  formatProductPrice,
  groupSelectedOptions,
  lbpPriceLabel,
  storeMediaUrl,
} from '../lib/storefront';
import {
  branchAddress,
  branchWhatsAppHref,
  primaryBranch,
} from '../lib/branches';
import { productCartLimit } from '../lib/cart';
import type { ShopCartController } from '../hooks/useShopCart';
import './ShopCart.css';

function CartThumbnail({ product }: { product?: Product }) {
  const src = assetUrl(storeMediaUrl(product?.imageKeys?.[0]));
  const [failed, setFailed] = useState<string>();
  return (
    <span className="shop-cart-image" aria-hidden="true">
      <Package size={24} />
      {src && failed !== src && (
        <img src={src} alt="" loading="lazy" onError={() => setFailed(src)} />
      )}
    </span>
  );
}

export function ShopCart({
  store,
  products,
  controller,
  lbpRate,
  onBrowse,
  onContact,
}: {
  store: Store;
  products: Product[];
  controller: ShopCartController;
  lbpRate?: number | null;
  onBrowse: () => void;
  onContact: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const { cart, busy, disabled, loading, error, failed, checkout } = controller;
  const branches = useMemo(() => store.branches ?? [], [store.branches]);
  const [branchId, setBranchId] = useState(
    () => primaryBranch(branches)?.id ?? '',
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const close = () => controller.setOpen(false);
  const selectedBranch = branches.find((branch) => branch.id === branchId);
  const selectedBranchWhatsApp = selectedBranch
    ? branchWhatsAppHref(selectedBranch)
    : undefined;
  const orderWhatsApp = branches.length
    ? selectedBranchWhatsApp || cart?.storeWhatsApp
    : cart?.storeWhatsApp;
  // The API already discounted every eligible line; these two fields exist so
  // the cart can name the saving instead of showing a total that silently
  // disagrees with the prices on the shop page.
  const offerPercent = cart?.offerPercent ?? 0;
  const discountCents = cart?.discountCents ?? '0';
  const offerDiscount =
    /^\d+$/u.test(discountCents) && discountCents !== '0'
      ? discountCents
      : null;
  const hasOffer = offerPercent > 0 && offerDiscount !== null;
  const baseSubtotalCents =
    cart && offerDiscount && /^\d+$/u.test(cart.subtotalCents)
      ? (BigInt(cart.subtotalCents) + BigInt(offerDiscount)).toString()
      : null;

  useEffect(() => {
    if (!branches.length) {
      if (branchId) setBranchId('');
      return;
    }
    if (!branches.some((branch) => branch.id === branchId))
      setBranchId(primaryBranch(branches)?.id ?? branches[0]?.id ?? '');
  }, [branches, branchId]);

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
      if (trigger instanceof HTMLElement && trigger.isConnected)
        trigger.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      className="shop-cart-dialog"
      aria-labelledby="shop-cart-title"
      onCancel={close}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="shop-cart-panel">
        <header className="shop-cart-header">
          <div className="shop-cart-heading">
            <span className="shop-cart-mark">
              <ShoppingCart size={22} />
            </span>
            <div>
              <h2 id="shop-cart-title">Your cart</h2>
              <p className="notranslate">{store.name}</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Close cart"
            onClick={close}
            autoFocus
          >
            <X size={22} />
          </button>
        </header>
        <div className="shop-cart-body" aria-busy={busy || loading}>
          {(busy || loading) && (
            <p className="shop-cart-progress" role="status">
              <LoaderCircle className="spin" size={16} aria-hidden="true" />
              {busy ? 'Updating your cart…' : 'Loading your cart…'}
            </p>
          )}
          {error && (
            <div className="shop-cart-error" role="alert">
              <p>{error}</p>
              <button
                type="button"
                className="text-button"
                disabled={busy || loading}
                onClick={controller.retry}
              >
                Refresh cart
              </button>
              <button type="button" className="text-button" onClick={onContact}>
                Contact shop
              </button>
            </div>
          )}
          {checkout ? (
            <section
              className="shop-cart-complete"
              aria-labelledby="shop-order-title"
            >
              <span className="shop-cart-mark">
                <Check size={25} />
              </span>
              <h3 id="shop-order-title">Your order message is ready</h3>
              <p>
                Send it to the shop on WhatsApp to confirm availability,
                delivery, and payment. Nothing has been sent yet.
              </p>
              {checkout.offerPercent &&
                checkout.discountCents &&
                checkout.discountCents !== '0' && (
                  <p className="shop-cart-offer-applied">
                    Shop sale · {checkout.offerPercent}% off saved{' '}
                    {formatProductPrice(
                      checkout.discountCents,
                      checkout.currency,
                    )}
                  </p>
                )}
              <strong>
                {formatProductPrice(checkout.totalCents, checkout.currency)}
              </strong>
              {(checkout.secondaryTotal ??
                lbpPriceLabel(
                  checkout.totalCents,
                  checkout.currency,
                  lbpRate,
                )) && (
                <small className="price-lbp">
                  {checkout.secondaryTotal ??
                    lbpPriceLabel(
                      checkout.totalCents,
                      checkout.currency,
                      lbpRate,
                    )}
                </small>
              )}
              {checkout.branchName && (
                <p className="shop-cart-branch-confirm">
                  <MapPin size={15} aria-hidden="true" />
                  Order for{' '}
                  <strong className="notranslate">{checkout.branchName}</strong>
                </p>
              )}
              {checkout.whatsappUrl ? (
                <a
                  className="primary-button"
                  href={checkout.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle size={18} /> Open WhatsApp{' '}
                  <ArrowUpRight size={16} />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              ) : (
                <p>
                  The shop’s WhatsApp link is unavailable. Copy the message
                  below and contact the shop directly.
                </p>
              )}
              <label className="shop-cart-field">
                Order message
                <textarea readOnly value={checkout.message} rows={8} />
              </label>
              <button
                type="button"
                className="secondary-button"
                onClick={onBrowse}
              >
                Continue shopping
              </button>
            </section>
          ) : cart?.items.length ? (
            <>
              <div className="shop-cart-summary">
                <p role="status">
                  {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'}
                </p>
                <button
                  type="button"
                  className="text-button"
                  disabled={disabled}
                  onClick={() => setConfirmClear(!confirmClear)}
                >
                  <Trash2 size={14} /> Clear cart
                </button>
              </div>
              {confirmClear && (
                <div className="shop-cart-confirm">
                  <p>Remove all items from this cart?</p>
                  <button
                    type="button"
                    className="text-button"
                    disabled={disabled}
                    onClick={() => {
                      controller.clear();
                      setConfirmClear(false);
                    }}
                  >
                    Remove all
                  </button>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() => setConfirmClear(false)}
                  >
                    Keep items
                  </button>
                </div>
              )}
              <ul className="shop-cart-items">
                {cart.items.map((item) => {
                  const product = products.find(
                    (entry) => entry.id === item.productId,
                  );
                  const unitLbp = lbpPriceLabel(
                    item.unitPriceCents,
                    cart.currency,
                    lbpRate,
                  );
                  const lineLbp = lbpPriceLabel(
                    item.lineTotalCents,
                    cart.currency,
                    lbpRate,
                  );
                  return (
                    <li key={item.id} className="shop-cart-item">
                      <CartThumbnail product={product} />
                      <div className="shop-cart-item-copy">
                        <h3 className="notranslate">{item.productName}</h3>
                        {/* One amount per row: with a single unit the line
                            total already is the unit price, so repeating it
                            here printed the same USD + LBP pair twice. The
                            unit price only adds information past one unit. */}
                        {item.quantity > 1 && (
                          <p>
                            {formatProductPrice(
                              item.unitPriceCents,
                              cart.currency,
                            )}{' '}
                            each
                            {unitLbp && (
                              <small className="price-lbp">
                                {unitLbp} each
                              </small>
                            )}
                          </p>
                        )}
                        {item.selectedOptions?.length ? (
                          <p className="shop-cart-item-options">
                            {groupSelectedOptions(item.selectedOptions).map(
                              (group) => (
                                <span className="notranslate" key={group.name}>
                                  {group.name}:{' '}
                                  {group.values.map((option, index) => (
                                    <span key={option.value}>
                                      {index ? ', ' : ''}
                                      <strong>{option.value}</strong>
                                      {option.multiple &&
                                        option.priceCents &&
                                        option.priceCents !== '0' && (
                                          <em>
                                            +
                                            {formatProductPrice(
                                              option.priceCents,
                                              cart.currency,
                                            )}
                                          </em>
                                        )}
                                    </span>
                                  ))}
                                </span>
                              ),
                            )}
                          </p>
                        ) : null}
                        {item.notes && (
                          <p className="notranslate" dir="auto">
                            {item.notes}
                          </p>
                        )}
                        <div className="shop-cart-item-actions">
                          <div
                            className="shop-cart-quantity"
                            role="group"
                            aria-label={`Quantity for ${item.productName}`}
                          >
                            <button
                              type="button"
                              disabled={disabled}
                              aria-label={
                                item.quantity === 1
                                  ? `Remove ${item.productName}`
                                  : `Decrease quantity of ${item.productName}`
                              }
                              onClick={() =>
                                controller.update(item, item.quantity - 1)
                              }
                            >
                              <Minus size={15} />
                            </button>
                            <output
                              aria-label={`Quantity of ${item.productName}`}
                            >
                              {item.quantity}
                            </output>
                            <button
                              type="button"
                              disabled={
                                disabled ||
                                item.quantity >= productCartLimit(product)
                              }
                              aria-label={`Increase quantity of ${item.productName}`}
                              onClick={() =>
                                controller.update(item, item.quantity + 1)
                              }
                            >
                              <Plus size={15} />
                            </button>
                          </div>
                          <button
                            type="button"
                            className="icon-button"
                            disabled={disabled}
                            aria-label={`Remove ${item.productName} from cart`}
                            onClick={() => controller.update(item, 0)}
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      <span className="shop-cart-line-total">
                        <strong>
                          {formatProductPrice(
                            item.lineTotalCents,
                            cart.currency,
                          )}
                        </strong>
                        {lineLbp && (
                          <small className="price-lbp">{lineLbp}</small>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <form
                id="shop-cart-checkout"
                className="shop-cart-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  controller.prepareCheckout({
                    customerName: name.trim(),
                    customerPhone: phone.trim(),
                    customerNotes: notes.trim(),
                    ...(branchId ? { branchId } : {}),
                  });
                }}
              >
                <h3>
                  Order details <span>(optional)</span>
                </h3>
                {branches.length > 0 && (
                  <fieldset className="shop-cart-branches">
                    <legend>
                      <MapPin size={15} aria-hidden="true" /> Order from
                    </legend>
                    <div className="shop-cart-branch-options">
                      {branches.map((branch) => {
                        const href = branchWhatsAppHref(branch);
                        return (
                          <label
                            className={`shop-cart-branch ${branchId === branch.id ? 'is-selected' : ''}`}
                            key={branch.id}
                          >
                            <input
                              type="radio"
                              name="shop-cart-branch"
                              value={branch.id}
                              checked={branchId === branch.id}
                              onChange={() => setBranchId(branch.id)}
                              disabled={busy}
                            />
                            <span className="shop-cart-branch-copy">
                              <strong>
                                {branch.name}
                                {branch.isPrimary && <em>Main</em>}
                              </strong>
                              <small>
                                {branchAddress(branch) ||
                                  'Ask the shop for the exact address'}
                              </small>
                              {!href && !cart?.storeWhatsApp && (
                                <span className="shop-cart-branch-warning">
                                  No WhatsApp number for this branch yet
                                </span>
                              )}
                            </span>
                            {branchId === branch.id && (
                              <Check size={18} aria-hidden="true" />
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </fieldset>
                )}
                <div className="shop-cart-fields">
                  <label className="shop-cart-field">
                    Your name
                    <input
                      autoComplete="name"
                      maxLength={255}
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      disabled={busy}
                    />
                  </label>
                  <label className="shop-cart-field">
                    Phone number
                    <input
                      type="tel"
                      autoComplete="tel"
                      maxLength={255}
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      disabled={busy}
                    />
                  </label>
                </div>
                <label className="shop-cart-field">
                  Note to the shop
                  <textarea
                    rows={3}
                    maxLength={1000}
                    placeholder={
                      store.storeType === 'restaurant_menu'
                        ? 'Allergies, pickup time, or special requests…'
                        : 'Delivery details or special requests…'
                    }
                    value={notes}
                    onChange={(event) => setNotes(event.target.value)}
                    disabled={busy}
                  />
                </label>
              </form>
            </>
          ) : (
            !loading &&
            !busy &&
            !failed && (
              <section className="shop-cart-empty">
                <span className="shop-cart-mark">
                  <ShoppingCart size={30} />
                </span>
                <h3>Your cart is waiting</h3>
                <p>
                  Add something you love from{' '}
                  <span className="notranslate">{store.name}</span>. Each shop
                  has its own cart.
                </p>
                <button
                  type="button"
                  className="primary-button"
                  onClick={onBrowse}
                >
                  {store.storeType === 'restaurant_menu'
                    ? 'Explore the menu'
                    : 'Explore products'}
                </button>
              </section>
            )
          )}
        </div>
        {!checkout && cart && cart.items.length > 0 && (
          <footer className="shop-cart-footer">
            {hasOffer && (
              <div className="shop-cart-offer-row">
                <span>Shop sale · {offerPercent}% off</span>
                <strong>
                  −{formatProductPrice(offerDiscount, cart.currency)}
                </strong>
              </div>
            )}
            <div className="shop-cart-total" aria-live="polite">
              <span>{hasOffer ? 'Total' : 'Subtotal'}</span>
              <strong className="price-stack shop-cart-total-price">
                {baseSubtotalCents && (
                  <small className="shop-cart-was">
                    {formatProductPrice(baseSubtotalCents, cart.currency)}
                  </small>
                )}
                {formatProductPrice(cart.subtotalCents, cart.currency)}
                {lbpPriceLabel(cart.subtotalCents, cart.currency, lbpRate) && (
                  <small className="price-lbp">
                    {lbpPriceLabel(cart.subtotalCents, cart.currency, lbpRate)}
                  </small>
                )}
              </strong>
            </div>
            <p>
              Delivery and any additional charges are confirmed with the shop.
            </p>
            {selectedBranch && (
              <p className="shop-cart-branch-note">
                <MapPin size={13} aria-hidden="true" /> Your order will be
                prepared by <strong>{selectedBranch.name}</strong>.
              </p>
            )}
            <button
              className="primary-button"
              type="submit"
              form="shop-cart-checkout"
              disabled={disabled || !orderWhatsApp}
            >
              {busy ? (
                <LoaderCircle className="spin" size={18} />
              ) : (
                <MessageCircle size={18} />
              )}
              Prepare WhatsApp order
            </button>
            {!orderWhatsApp && (
              <p>
                {branches.length > 0
                  ? 'This branch hasn’t set a WhatsApp number yet. Choose another branch or contact the shop.'
                  : 'This shop hasn’t set up WhatsApp orders yet.'}{' '}
                <button
                  type="button"
                  className="text-button"
                  onClick={onContact}
                >
                  Contact shop
                </button>
              </p>
            )}
          </footer>
        )}
      </div>
    </dialog>
  );
}

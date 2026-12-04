"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { LocationIcon } from "@/components/ui/icons";
import { CartItemCard } from "@/features/cart/components/cart-item-card";
import { Footer } from "@/features/discovery/components/footer";
import { Header } from "@/features/discovery/components/header";
import { CustomizationDialog } from "@/features/merchant/components/customization-dialog";
import {
  cartBackedMenu,
  cartBackedMerchant,
  cartItemSelections,
  createCartItem,
  formatCartMoney,
  validateCart,
} from "@/services/cart-service";
import { marketplaceDiscoveryService } from "@/services/marketplace-discovery-service";
import { mockCouponService } from "@/services/mock-coupon-service";
import { useCart } from "@/state/cart-state";
import type { CartItem, CouponValidationResult } from "@/types/cart";
import type { DietaryFilter, Merchant } from "@/types/discovery";
import type {
  CustomizationSelections,
  MenuItem,
  MerchantMenuData,
  MerchantOffer,
} from "@/types/merchant-detail";

export function CartPage() {
  const router = useRouter();
  const {
    cart,
    hydrated,
    totals,
    updateQuantity,
    updateItem,
    removeItem,
    restoreItem,
    applyCoupon,
    removeCoupon,
  } = useCart();
  const [location, setLocation] = useState("Indiranagar, Bengaluru");
  const [query, setQuery] = useState("");
  const [dietary, setDietary] = useState<DietaryFilter>("ALL");
  const [couponCode, setCouponCode] = useState("");
  const [couponResult, setCouponResult] = useState<CouponValidationResult | null>(null);
  const [couponLoading, setCouponLoading] = useState(false);
  const [removedItem, setRemovedItem] = useState<CartItem | null>(null);
  const [editingItem, setEditingItem] = useState<CartItem | null>(null);
  const [validationMessages, setValidationMessages] = useState<string[]>([]);
  const [canonicalMerchant, setCanonicalMerchant] = useState<Merchant | null>(null);
  const [menu, setMenu] = useState<MerchantMenuData | null>(null);
  const [offers, setOffers] = useState<MerchantOffer[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!cart.merchantId) {
      setCanonicalMerchant(null);
      setMenu(null);
      setOffers([]);
      return;
    }
    setMenuLoading(true);
    Promise.all([
      marketplaceDiscoveryService.getMerchantById(cart.merchantId),
      marketplaceDiscoveryService.getMerchantMenu(cart.merchantId),
      marketplaceDiscoveryService.getMerchantOffers(cart.merchantId),
    ])
      .then(([merchant, nextMenu, nextOffers]) => {
        if (!active) return;
        const recoveredMerchant = merchant ?? cartBackedMerchant(cart);
        setCanonicalMerchant(recoveredMerchant);
        setMenu(
          nextMenu ?? (recoveredMerchant ? { categories: [], items: cartBackedMenu(cart) } : null),
        );
        setOffers(nextOffers);
      })
      .catch(() => {
        if (!active) return;
        const recoveredMerchant = cartBackedMerchant(cart);
        setCanonicalMerchant(recoveredMerchant);
        setMenu(recoveredMerchant ? { categories: [], items: cartBackedMenu(cart) } : null);
        setOffers([]);
      })
      .finally(() => {
        if (active) setMenuLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cart]);
  const editingMenuItem = editingItem
    ? (menu?.items.find((item) => item.id === editingItem.menuItemId) ?? null)
    : null;
  const editSelections = useMemo(
    () => (editingItem ? cartItemSelections(editingItem) : {}),
    [editingItem],
  );

  const closeEditor = useCallback(() => setEditingItem(null), []);

  async function submitCoupon() {
    setCouponLoading(true);
    const result = await mockCouponService.validate(couponCode, cart);
    setCouponResult(result);
    if (result.coupon) applyCoupon(result.coupon);
    setCouponLoading(false);
  }

  function removeLine(item: CartItem) {
    removeItem(item.id);
    setRemovedItem(item);
  }

  function confirmEdit(item: MenuItem, quantity: number, selections: CustomizationSelections) {
    if (!editingItem || !canonicalMerchant) return;
    updateItem(createCartItem(item, canonicalMerchant, quantity, selections, editingItem.id));
    setEditingItem(null);
  }

  function proceedToCheckout() {
    if (menuLoading) {
      // Checkout performs the same server-backed menu validation while it
      // loads. Do not leave the customer on a cart that looks unresponsive
      // just because the secondary cart-page lookup is still in flight.
      router.push("/checkout");
      return;
    }
    const result = validateCart(cart, canonicalMerchant, menu?.items ?? []);
    if (!result.valid) {
      setValidationMessages(
        result.issues.length
          ? result.issues.map((issue) => issue.message)
          : ["Add an item before continuing."],
      );
    }
    // Cart validation is advisory here. The checkout page repeats it against
    // the latest restaurant/menu data and blocks order submission when the
    // cart is actually invalid. Navigating first is important for persisted
    // carts whose lookup data is stale or temporarily unavailable.
    router.push("/checkout");
  }

  const header = (
    <Header
      dietary={dietary}
      homeHref="/"
      location={location}
      onDietaryChange={setDietary}
      onLocationChange={setLocation}
      onQueryChange={setQuery}
      onSearchSubmit={() =>
        router.push(
          query.trim() ? `/discover?query=${encodeURIComponent(query.trim())}` : "/discover",
        )
      }
      query={query}
    />
  );

  if (!hydrated) {
    return (
      <div className="cart-page" id="top">
        {header}
        <main aria-busy="true" aria-label="Loading cart" className="cart-loading">
          <span className="skeleton" />
          <span className="skeleton" />
        </main>
      </div>
    );
  }

  if (!cart.items.length) {
    return (
      <div className="cart-page" id="top">
        {header}
        <main className="cart-empty">
          <span className="cart-empty__bag" aria-hidden="true">
            FD
          </span>
          <p>Your next favourite meal starts here</p>
          <h1>Your cart is empty</h1>
          <span>Add something delicious from a nearby restaurant or hotel kitchen.</span>
          <Link className="button button--primary" href="/discover">
            Explore restaurants
          </Link>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="cart-page" id="top">
      {header}
      <main className="cart-layout">
        <section className="cart-main" aria-labelledby="cart-title">
          <Link className="cart-back-link" href={`/restaurants/${cart.merchantId}`}>
            ← Back to restaurant
          </Link>
          <div className="cart-merchant-heading">
            <div>
              <span>
                {cart.items[0]?.merchantBusinessType === "HOTEL"
                  ? "Hotel kitchen cart"
                  : "Restaurant cart"}
              </span>
              <h1 id="cart-title">Your order from {cart.merchantName}</h1>
              <p>
                {cart.items[0]?.merchantEtaLabel} •{" "}
                {formatCartMoney(cart.items[0]?.merchantDeliveryFeeMinor ?? 0)} delivery
              </p>
            </div>
            <Link href={`/restaurants/${cart.merchantId}`}>Add more items</Link>
          </div>

          <ul className="cart-items" aria-label="Cart items">
            {cart.items.map((item) => (
              <CartItemCard
                item={item}
                key={item.id}
                onEdit={setEditingItem}
                onQuantityChange={updateQuantity}
                onRemove={removeLine}
              />
            ))}
          </ul>

          {removedItem ? (
            <div className="cart-undo" role="status">
              <span>{removedItem.name} removed.</span>
              <button
                onClick={() => {
                  restoreItem(removedItem);
                  setRemovedItem(null);
                }}
                type="button"
              >
                Undo
              </button>
            </div>
          ) : null}

          <section className="cart-coupon" aria-labelledby="coupon-title">
            <span>Demo offers</span>
            <h2 id="coupon-title">Apply a promo code</h2>
            {cart.coupon ? (
              <div className="cart-coupon__applied">
                <div>
                  <strong>{cart.coupon.code}</strong>
                  <p>{cart.coupon.label}</p>
                </div>
                <button
                  onClick={() => {
                    removeCoupon();
                    setCouponResult(null);
                  }}
                  type="button"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="cart-coupon__form">
                <label htmlFor="coupon-code">Promo code</label>
                <div>
                  <input
                    id="coupon-code"
                    onChange={(event) => setCouponCode(event.target.value)}
                    placeholder="Try SAVE20"
                    value={couponCode}
                  />
                  <button
                    disabled={!couponCode.trim() || couponLoading}
                    onClick={submitCoupon}
                    type="button"
                  >
                    {couponLoading ? "Checking…" : "Apply"}
                  </button>
                </div>
              </div>
            )}
            {couponResult ? (
              <p
                className={`cart-coupon__message cart-coupon__message--${couponResult.status.toLocaleLowerCase()}`}
                role="status"
              >
                {couponResult.message}
              </p>
            ) : null}
            {offers[0] ? (
              <p className="cart-demo-offer">
                <strong>{offers[0].title}</strong> Demo offer shown for reference; final eligibility
                requires the future promotion service.
              </p>
            ) : null}
          </section>

          <section className="cart-delivery-location" aria-labelledby="delivery-title">
            <LocationIcon />
            <div>
              <span>Browsing near</span>
              <h2 id="delivery-title">{location}</h2>
              <p>Your final delivery address is selected securely at checkout.</p>
            </div>
            <button
              onClick={() =>
                setLocation(
                  location === "Indiranagar, Bengaluru"
                    ? "Koramangala, Bengaluru"
                    : "Indiranagar, Bengaluru",
                )
              }
              type="button"
            >
              Change
            </button>
          </section>
        </section>

        <aside className="cart-summary" aria-labelledby="order-summary-title">
          <span>Estimated pricing</span>
          <h2 id="order-summary-title">Order summary</h2>
          <dl>
            <div>
              <dt>Subtotal</dt>
              <dd>{formatCartMoney(totals.subtotalMinor)}</dd>
            </div>
            <div>
              <dt>Discount</dt>
              <dd>−{formatCartMoney(totals.discountMinor)}</dd>
            </div>
            <div>
              <dt>Delivery fee</dt>
              <dd>{formatCartMoney(totals.deliveryFeeMinor)}</dd>
            </div>
            <div>
              <dt>Platform fee</dt>
              <dd>{formatCartMoney(totals.platformFeeMinor)}</dd>
            </div>
            <div>
              <dt>Estimated tax</dt>
              <dd>{formatCartMoney(totals.taxMinor)}</dd>
            </div>
            <div className="cart-summary__total">
              <dt>Total</dt>
              <dd>{formatCartMoney(totals.finalTotalMinor)}</dd>
            </div>
          </dl>
          <p>Availability and totals are refreshed and confirmed by the server at checkout.</p>
          {validationMessages.length ? (
            <div className="cart-validation" role="alert">
              {validationMessages.map((message) => (
                <p key={message}>{message}</p>
              ))}
            </div>
          ) : null}
          <button
            className="button button--primary cart-checkout-button"
            onClick={proceedToCheckout}
            type="button"
          >
            Proceed to checkout
          </button>
          <Link className="cart-continue-link" href={`/restaurants/${cart.merchantId}`}>
            Continue shopping
          </Link>
        </aside>
      </main>
      <CustomizationDialog
        initialQuantity={editingItem?.quantity ?? 1}
        initialSelections={editSelections}
        item={editingMenuItem}
        onClose={closeEditor}
        onConfirm={confirmEdit}
        submitLabel="Update item"
      />
      <Footer />
    </div>
  );
}

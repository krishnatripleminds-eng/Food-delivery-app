"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { AddressDialog } from "@/features/checkout/components/address-dialog";
import { CheckoutItem } from "@/features/checkout/components/checkout-item";
import { Footer } from "@/features/discovery/components/footer";
import { Header } from "@/features/discovery/components/header";
import {
  calculateCartTotals,
  formatCartMoney,
  validateCart,
} from "@/services/cart-service";
import {
  checkoutProfileCompletionHref,
  createCheckoutSubmissionGuard,
} from "@/services/checkout-service";
import {
  CustomerOrderApiError,
  customerOrderApiService,
  orderConfirmation,
} from "@/services/customer-order-api-service";
import { createDemoGuestOrder } from "@/services/demo-guest-order-service";
import { marketplaceDiscoveryService } from "@/services/marketplace-discovery-service";
import {
  checkoutLocaleConfig,
  mockCheckoutService,
  paymentMethodsForTotal,
} from "@/services/mock-checkout-service";
import { mockCouponService } from "@/services/mock-coupon-service";
import { paymentApiService } from "@/services/payment-api-service";
import { firebaseAuthService } from "@/services/firebase-auth-service";
import { useCart } from "@/state/cart-state";
import { useCheckout } from "@/state/checkout-state";
import { useAuthSession } from "@/state/auth-session";
import { useOrders } from "@/state/order-state";
import type { DeliveryAddress, PaymentMethod } from "@/types/checkout";
import type { DietaryFilter, Merchant } from "@/types/discovery";
import type { MenuItem } from "@/types/merchant-detail";

const instructionPresets = [
  "Leave at the door",
  "Ring the bell",
  "Call when arriving",
  "Leave with security",
];

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default function CheckoutPage() {
  const router = useRouter();
  const { status: authStatus, role: authRole, signOut } = useAuthSession();
  const {
    cart,
    hydrated: cartHydrated,
    itemCount,
    totals,
    applyCoupon,
    removeCoupon,
    clearCart,
  } = useCart();
  const {
    checkout,
    hydrated: checkoutHydrated,
    selectAddress,
    addAddress,
    updateAddress,
    removeAddress,
    setContactPhone,
    setInstructions,
    setContactless,
    setPaymentMethod,
    setPaymentDetails,
    setPricingSnapshot,
    setConfirmation,
  } = useCheckout();
  const { refresh: refreshOrders } = useOrders();
  const [location, setLocation] = useState("Indiranagar, Bengaluru");
  const [query, setQuery] = useState("");
  const [dietary, setDietary] = useState<DietaryFilter>("ALL");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<DeliveryAddress | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [couponMessage, setCouponMessage] = useState("");
  const [couponBusy, setCouponBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [switchingAccount, setSwitchingAccount] = useState(false);
  const [submissionError, setSubmissionError] = useState("");
  const submissionGuard = useMemo(() => createCheckoutSubmissionGuard(), []);
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [onlinePaymentsAvailable, setOnlinePaymentsAvailable] = useState(false);
  const [demoPaymentsEnabled, setDemoPaymentsEnabled] = useState(false);
  const resumePlacementRef = useRef(false);
  const cartHasDemoMenuItems = cart.items.some((item) => !uuidPattern.test(item.menuItemId));

  function submitMainNavigationSearch() {
    const value = query.trim();
    router.push(value ? `/discover?query=${encodeURIComponent(value)}` : "/discover");
  }

  useEffect(() => {
    let active = true;
    void paymentApiService
      .methods()
      .then((configuration) => {
        if (!active) return;
        setOnlinePaymentsAvailable(configuration.onlinePaymentsAvailable);
        setDemoPaymentsEnabled(Boolean(configuration.demoMode));
      })
      .catch(() => {
        if (!active) return;
        setOnlinePaymentsAvailable(false);
        setDemoPaymentsEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!cart.merchantId) {
      setMerchant(null);
      setMenuItems([]);
      return;
    }
    setMenuLoading(true);
    Promise.all([
      marketplaceDiscoveryService.getMerchantById(cart.merchantId),
      marketplaceDiscoveryService.getMerchantMenu(cart.merchantId),
    ])
      .then(([nextMerchant, nextMenu]) => {
        if (!active) return;
        // Only database-backed restaurant/menu data may pass checkout. A
        // persisted demo cart can still be displayed elsewhere, but falling
        // back to it here sends non-UUID menu IDs to the order API.
        setMerchant(nextMerchant);
        setMenuItems(nextMenu?.items ?? []);
      })
      .catch(() => {
        if (!active) return;
        setMerchant(null);
        setMenuItems([]);
      })
      .finally(() => {
        if (active) setMenuLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cart]);
  const cartValidation = useMemo(
    () => validateCart(cart, merchant, menuItems),
    [cart, merchant, menuItems],
  );
  const paymentMethods = useMemo(() => {
    const methods = paymentMethodsForTotal(totals.finalTotalMinor, onlinePaymentsAvailable);
    if (!demoPaymentsEnabled) return methods;
    return methods.map((method) =>
      method.id === "COD"
        ? method
        : { ...method, description: "Demo payment — no money will be charged." },
    );
  }, [demoPaymentsEnabled, onlinePaymentsAvailable, totals.finalTotalMinor]);

  useEffect(() => {
    // When online providers are not configured, COD is the only available
    // payment method. Select it by default so the final action is usable
    // without requiring a customer to discover a disabled payment section.
    if (
      checkout.paymentMethod === null &&
      paymentMethods.some((method) => method.id === "COD" && method.available)
    ) {
      setPaymentMethod("COD");
    }
  }, [checkout.paymentMethod, paymentMethods, setPaymentMethod]);

  const validationContext = useMemo(
    () => ({ cart, totals, cartValid: cartValidation.valid, paymentMethods }),
    [cart, totals, cartValidation.valid, paymentMethods],
  );
  const checkoutValidation = useMemo(
    () => mockCheckoutService.validateCheckout(checkout, validationContext),
    [checkout, validationContext],
  );

  useEffect(() => {
    if (
      cartHydrated &&
      checkoutHydrated &&
      checkout.pricingSnapshotMinor === null &&
      cart.items.length
    ) {
      setPricingSnapshot(totals.finalTotalMinor);
    }
  }, [
    cart.items.length,
    cartHydrated,
    checkout.pricingSnapshotMinor,
    checkoutHydrated,
    setPricingSnapshot,
    totals.finalTotalMinor,
  ]);

  useEffect(() => {
    if (authStatus !== "SIGNED_IN" || authRole !== "CUSTOMER" || resumePlacementRef.current) return;
    if (window.sessionStorage.getItem("food-delivery.checkout-resume-placement") !== "1") return;
    window.sessionStorage.removeItem("food-delivery.checkout-resume-placement");
    resumePlacementRef.current = true;
    void placeOrder();
  }, [authRole, authStatus]);

  if (!cartHydrated || !checkoutHydrated || (cart.items.length > 0 && menuLoading)) {
    return (
      <CheckoutShell
        dietary={dietary}
        location={location}
        query={query}
        setDietary={setDietary}
        setLocation={setLocation}
        setQuery={setQuery}
        onSearchSubmit={submitMainNavigationSearch}
      >
        <main className="checkout-loading" aria-label="Loading checkout" aria-live="polite">
          <span className="skeleton" />
          <span className="skeleton" />
          <span className="skeleton" />
        </main>
      </CheckoutShell>
    );
  }

  if (!cartValidation.valid) {
    return (
      <CheckoutShell
        dietary={dietary}
        location={location}
        query={query}
        setDietary={setDietary}
        setLocation={setLocation}
        setQuery={setQuery}
        onSearchSubmit={submitMainNavigationSearch}
      >
        <main className="checkout-state">
          <div className="empty-state">
            <span>Checkout paused</span>
            <h1>Your cart needs attention.</h1>
            <p>{cartValidation.issues[0]?.message ?? "Add an available item before continuing."}</p>
            <Link className="button button--primary" href="/cart">
              Review cart
            </Link>
          </div>
        </main>
      </CheckoutShell>
    );
  }

  async function handleCoupon(event: FormEvent) {
    event.preventDefault();
    setCouponBusy(true);
    const result = await mockCouponService.validate(couponCode, cart);
    setCouponBusy(false);
    setCouponMessage(result.message);
    if (result.status === "VALID" && result.coupon) {
      const coupon = result.coupon;
      applyCoupon(coupon);
      setCouponCode("");
      // The updated deterministic total becomes the new accepted checkout snapshot.
      const nextCart = { ...cart, coupon };
      setPricingSnapshot(calculateCartTotals(nextCart).finalTotalMinor);
    }
  }

  async function switchToCustomerAccount() {
    // A delivery, merchant, worker, or admin account cannot create a customer
    // order. Sign out first so the customer sign-in screen does not restore the
    // same incompatible Firebase session and bounce straight back to checkout.
    setSwitchingAccount(true);
    setSubmissionError("");
    window.sessionStorage.setItem("food-delivery.checkout-resume-placement", "1");
    try {
      await signOut();
      router.push("/login?role=customer&continue=checkout");
    } catch {
      setSubmissionError("We could not switch accounts. Please sign out and sign in with a customer account.");
      setSwitchingAccount(false);
    }
  }

  async function placeOrder() {
    // Keep order placement behind the customer auth boundary. The API also
    // validates the token, but this prevents a signed-out customer from ever
    // entering the placement flow and gives them the existing sign-in screen.
    if (authStatus === "LOADING") return;
    if (authStatus !== "SIGNED_IN") {
      if (demoPaymentsEnabled) {
        completeDemoGuestOrder();
        return;
      }
      window.sessionStorage.setItem("food-delivery.checkout-resume-placement", "1");
      router.push("/login?continue=checkout");
      return;
    }
    if (submitting) return;

    // Demo catalog entries deliberately use local IDs, while the real order
    // API correctly accepts only persisted menu UUIDs. Complete these carts
    // through the local order flow instead of sending a request that can only
    // fail with the unhelpful “Refresh your cart” message.
    if (cartHasDemoMenuItems) {
      if (demoPaymentsEnabled) {
        completeDemoGuestOrder();
        return;
      }
      setSubmissionError("This cart contains demo menu items. Return to the menu and add a live item before placing a real order.");
      return;
    }

    // Show progress before the role/API checks. Those checks can involve a
    // token refresh and network retry, and otherwise make a working button
    // appear unresponsive to the customer.
    setSubmitting(true);
    setSubmissionError("");
    let submissionAcquired = false;
    try {
      // Firebase can still have a signed-in partner/admin identity while the
      // customer checkout is open. Do not send that token to the customer API;
      // it will be rejected with a misleading "Customer access is required"
      // error. Return to the customer sign-in flow while preserving the cart.
      if (authRole && authRole !== "CUSTOMER") {
        if (demoPaymentsEnabled) {
          completeDemoGuestOrder();
          return;
        }
        setSubmissionError("This is a delivery, partner, or staff account. Switch to a customer account to place this order.");
        return;
      }
      // Reconcile the role with the API immediately before creating the order.
      // Firebase can restore a session while the application role is still
      // settling, and sending a partner/admin token to /orders produces a 403.
      const identity = await firebaseAuthService.syncApplicationIdentity();
      const serverRole = (identity.user as { role?: string } | null)?.role;
      if (serverRole !== "CUSTOMER") {
        setSubmissionError("This account is not registered as a customer. Switch to a customer account to place this order.");
        return;
      }
      if (!checkoutValidation.valid) return;
      submissionAcquired = submissionGuard.tryAcquire();
      if (!submissionAcquired) return;
      const order = await customerOrderApiService.place(cart, checkout);
      const payment = order.paymentMethod !== "COD" ? await paymentApiService.initiate(order) : null;
      setConfirmation(
        orderConfirmation({
          ...order,
          paymentState: payment?.normalizedStatus ?? order.paymentState,
        }),
      );
      customerOrderApiService.completePlacement();
      // The items now belong to the placed order; keep the cart ready for a new order.
      clearCart();
      setPricingSnapshot(null);
      router.push("/order-confirmation");
      // Refreshing the order history is useful but not part of placement's
      // critical path. A failed refresh must never hide a successfully placed
      // order or prevent the confirmation redirect.
      void refreshOrders().catch(() => undefined);
    } catch (error) {
      if (error instanceof Error && !(error instanceof CustomerOrderApiError)) {
        setSubmissionError(`${error.message} Your cart is safe—please try again.`);
        return;
      }
      if (error instanceof CustomerOrderApiError && (error.status === 401 || error.status === 403)) {
        router.push("/login?continue=checkout");
        return;
      }
      setSubmissionError(
        error instanceof Error
          ? `${error.message} Your cart is safe—please try again.`
          : "Checkout is temporarily unavailable. Your cart is safe—please try again.",
      );
    } finally {
      if (submissionAcquired) submissionGuard.release();
      setSubmitting(false);
    }
  }

  function completeDemoGuestOrder() {
    if (!checkoutValidation.valid) return;
    const order = createDemoGuestOrder(cart, checkout, totals);
    setConfirmation(orderConfirmation(order));
    customerOrderApiService.completePlacement();
    clearCart();
    setPricingSnapshot(null);
    router.push("/order-confirmation");
    void refreshOrders().catch(() => undefined);
  }

  const selectedAddress = checkout.addresses.find(
    (address) => address.id === checkout.selectedAddressId,
  );
  const priceChanged = checkoutValidation.issues.some((issue) => issue.code === "PRICE_CHANGED");
  const firstIssue = checkoutValidation.issues.find((issue) => issue.code !== "PRICE_CHANGED");
  // A signed-in Firebase user is not enough to submit a customer order. Until
  // the application role resolves to CUSTOMER, show the account switch action
  // rather than offering a button that would only fail during submission.
  const requiresCustomerAccount =
    !demoPaymentsEnabled && authStatus === "SIGNED_IN" && authRole !== "CUSTOMER";

  return (
    <CheckoutShell
      dietary={dietary}
      location={location}
      query={query}
      setDietary={setDietary}
      setLocation={setLocation}
      setQuery={setQuery}
      onSearchSubmit={submitMainNavigationSearch}
    >
      <main className="checkout-page">
        <nav aria-label="Checkout progress" className="checkout-stepper">
          <span className="checkout-stepper__done">Cart</span>
          <span className="checkout-stepper__active">Delivery</span>
          <span>Payment</span>
          <span>Review</span>
        </nav>
        <div className="checkout-heading">
          <div>
            <span>Secure checkout</span>
            <h1>Checkout</h1>
            <p>Review every detail before placing your order.</p>
          </div>
          <Link href="/cart">← Edit cart</Link>
        </div>
        <div className="checkout-layout">
          <div className="checkout-main">
            <section className="checkout-card" aria-labelledby="delivery-address-title">
              <div className="checkout-card__heading">
                <div>
                  <span>01</span>
                  <div>
                    <h2 id="delivery-address-title">Delivery address</h2>
                    <p>Choose a saved address or enter one manually.</p>
                  </div>
                </div>
                <button
                  className="checkout-text-button"
                  onClick={() => {
                    setEditingAddress(null);
                    setDialogOpen(true);
                  }}
                  type="button"
                >
                  + Add address
                </button>
              </div>
              <div className="checkout-addresses">
                {checkout.addresses.map((address) => (
                  <article
                    className={
                      address.id === checkout.selectedAddressId
                        ? "checkout-address checkout-address--selected"
                        : "checkout-address"
                    }
                    key={address.id}
                  >
                    <label>
                      <input
                        checked={address.id === checkout.selectedAddressId}
                        name="delivery-address"
                        onChange={() => selectAddress(address.id)}
                        type="radio"
                      />
                      <span>
                        <strong>
                          {address.label === "HOME"
                            ? "Home"
                            : address.label === "WORK"
                              ? "Work"
                              : "Other"}
                          {address.isDefault ? <small>Default</small> : null}
                        </strong>
                        <span>
                          {address.recipientName} · {address.phone}
                        </span>
                        <span>
                          {address.addressLine1}
                          {address.addressLine2 ? `, ${address.addressLine2}` : ""}
                        </span>
                        <span>
                          {address.city}, {address.state} {address.postalCode}
                        </span>
                      </span>
                    </label>
                    <div>
                      <button
                        onClick={() => {
                          setEditingAddress(address);
                          setDialogOpen(true);
                        }}
                        type="button"
                      >
                        Edit
                      </button>
                      <button onClick={() => removeAddress(address.id)} type="button">
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
                {!checkout.addresses.length ? (
                  <p className="checkout-inline-error" role="alert">
                    Add a delivery address to continue.
                  </p>
                ) : null}
              </div>
            </section>

            <section className="checkout-card" aria-labelledby="contact-title">
              <div className="checkout-card__heading">
                <div>
                  <span>02</span>
                  <div>
                    <h2 id="contact-title">Contact & instructions</h2>
                    <p>Only the information needed for this delivery.</p>
                  </div>
                </div>
              </div>
              <label className="checkout-field" htmlFor="contact-phone">
                <span>Contact number</span>
                <input
                  autoComplete="tel"
                  id="contact-phone"
                  inputMode="tel"
                  onChange={(event) => setContactPhone(event.target.value)}
                  placeholder="+91 9876543210"
                  value={checkout.contactPhone}
                />
              </label>
              {!/^\+?91[ -]?[6-9]\d{9}$/.test(checkout.contactPhone.replaceAll(" ", "")) ? (
                <p className="checkout-field-help">
                  Phone missing?{" "}
                  <Link href={checkoutProfileCompletionHref()}>
                    Complete only this profile detail
                  </Link>
                  .
                </p>
              ) : null}
              <fieldset className="checkout-instruction-presets">
                <legend className="sr-only">Instruction suggestions</legend>
                {instructionPresets.map((preset) => (
                  <button key={preset} onClick={() => setInstructions(preset)} type="button">
                    {preset}
                  </button>
                ))}
              </fieldset>
              <label className="checkout-field" htmlFor="delivery-instructions">
                <span>
                  Delivery instructions <small>Optional</small>
                </span>
                <textarea
                  id="delivery-instructions"
                  maxLength={checkoutLocaleConfig.instructionsMaximumLength}
                  onChange={(event) => setInstructions(event.target.value)}
                  placeholder="Gate, landmark or handoff note"
                  rows={3}
                  value={checkout.deliveryInstructions}
                />
                <small>
                  {checkout.deliveryInstructions.length}/
                  {checkoutLocaleConfig.instructionsMaximumLength}
                </small>
              </label>
              <label className="checkout-check">
                <input
                  checked={checkout.contactlessDelivery}
                  onChange={(event) => setContactless(event.target.checked)}
                  type="checkbox"
                />
                <span>
                  <strong>Contactless delivery</strong>
                  <small>Ask the delivery partner to leave the order at your door.</small>
                </span>
              </label>
            </section>

            <section className="checkout-card" aria-labelledby="delivery-option-title">
              <div className="checkout-card__heading">
                <div>
                  <span>03</span>
                  <div>
                    <h2 id="delivery-option-title">Delivery option</h2>
                    <p>Your current estimated delivery window.</p>
                  </div>
                </div>
              </div>
              <div className="checkout-delivery-option">
                <span aria-hidden="true">◷</span>
                <div>
                  <strong>Standard delivery</strong>
                  <p>Estimated {cart.items[0]?.merchantEtaLabel}</p>
                </div>
                <strong>Included</strong>
              </div>
            </section>

            <section className="checkout-card" aria-labelledby="payment-title">
              <div className="checkout-card__heading">
                <div>
                  <span>04</span>
                  <div>
                    <h2 id="payment-title">Payment method</h2>
                    <p>The server confirms availability and remains authoritative for payment.</p>
                  </div>
                </div>
              </div>
              <fieldset className="checkout-payments">
                <legend className="sr-only">Choose payment method</legend>
                {paymentMethods.map((method) => (
                  <div
                    className={
                      checkout.paymentMethod === method.id
                        ? "checkout-payment checkout-payment--selected"
                        : "checkout-payment"
                    }
                    key={method.id}
                  >
                    <label>
                      <input
                        checked={checkout.paymentMethod === method.id}
                        disabled={!method.available}
                        name="payment-method"
                        onChange={() => setPaymentMethod(method.id)}
                        type="radio"
                      />
                      <span>
                        <strong>{method.name}</strong>
                        <small>
                          {method.available ? method.description : method.unavailableReason}
                        </small>
                      </span>
                    </label>
                    {checkout.paymentMethod === method.id && method.available ? (
                      <PaymentDetails
                        method={method.id}
                        bankId={checkout.paymentDetails.bankId}
                        walletProvider={checkout.paymentDetails.walletProvider}
                        acknowledged={checkout.paymentDetails.acknowledgedProviderHandoff}
                        demoMode={demoPaymentsEnabled}
                        onChange={setPaymentDetails}
                      />
                    ) : null}
                  </div>
                ))}
              </fieldset>
              {demoPaymentsEnabled ? (
                <p className="checkout-payment__note">
                  Demo payment mode is active. Online choices complete a simulated payment and do
                  not charge real money.
                </p>
              ) : null}
            </section>

            <section className="checkout-card" aria-labelledby="items-title">
              <div className="checkout-card__heading">
                <div>
                  <span>05</span>
                  <div>
                    <h2 id="items-title">Order review</h2>
                    <p>
                      {cart.merchantName} · {cart.items[0]?.merchantBusinessType}
                    </p>
                  </div>
                </div>
                <Link href="/cart">Edit cart</Link>
              </div>
              <ul className="checkout-items">
                {cart.items.map((item) => (
                  <CheckoutItem item={item} key={item.id} />
                ))}
              </ul>
            </section>
          </div>

          <aside className="checkout-summary" aria-label="Final order summary">
            <span className="checkout-summary__eyebrow">Final review</span>
            <h2>{cart.merchantName}</h2>
            <p>
              {itemCount} {itemCount === 1 ? "item" : "items"} · Single merchant
            </p>
            <div className="checkout-coupon">
              <strong>Offers</strong>
              {cart.coupon ? (
                <div className="checkout-coupon__applied">
                  <span>
                    <strong>{cart.coupon.code}</strong>
                    <small>{cart.coupon.label}</small>
                  </span>
                  <button
                    onClick={() => {
                      const nextCart = { ...cart, coupon: null };
                      removeCoupon();
                      setPricingSnapshot(calculateCartTotals(nextCart).finalTotalMinor);
                      setCouponMessage("Coupon removed.");
                    }}
                    type="button"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCoupon}>
                  <label className="sr-only" htmlFor="checkout-coupon">
                    Demo coupon
                  </label>
                  <input
                    id="checkout-coupon"
                    onChange={(event) => setCouponCode(event.target.value)}
                    placeholder="SAVE20"
                    value={couponCode}
                  />
                  <button disabled={couponBusy || !couponCode.trim()} type="submit">
                    {couponBusy ? "Checking…" : "Apply"}
                  </button>
                </form>
              )}
              {couponMessage ? <small role="status">{couponMessage}</small> : null}
            </div>
            <dl className="checkout-totals">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatCartMoney(totals.subtotalMinor)}</dd>
              </div>
              {totals.discountMinor ? (
                <div className="checkout-totals__discount">
                  <dt>Discount</dt>
                  <dd>−{formatCartMoney(totals.discountMinor)}</dd>
                </div>
              ) : null}
              <div>
                <dt>Delivery fee</dt>
                <dd>
                  {totals.deliveryFeeMinor ? formatCartMoney(totals.deliveryFeeMinor) : "Free"}
                </dd>
              </div>
              <div>
                <dt>Platform fee</dt>
                <dd>{formatCartMoney(totals.platformFeeMinor)}</dd>
              </div>
              <div>
                <dt>Estimated tax</dt>
                <dd>{formatCartMoney(totals.taxMinor)}</dd>
              </div>
              <div className="checkout-totals__final">
                <dt>Total</dt>
                <dd>{formatCartMoney(totals.finalTotalMinor)}</dd>
              </div>
            </dl>
            {selectedAddress ? (
              <div className="checkout-summary__delivery">
                <span>Deliver to</span>
                <strong>
                  {selectedAddress.label === "HOME"
                    ? "Home"
                    : selectedAddress.label === "WORK"
                      ? "Work"
                      : "Other"}
                </strong>
                <small>
                  {selectedAddress.addressLine1}, {selectedAddress.city}
                </small>
              </div>
            ) : null}
            {priceChanged ? (
              <div className="checkout-alert" role="alert">
                <strong>Your order total has changed.</strong>
                <button onClick={() => setPricingSnapshot(totals.finalTotalMinor)} type="button">
                  Update total
                </button>
                <Link href="/cart">Review cart</Link>
              </div>
            ) : firstIssue ? (
              <p className="checkout-inline-error" role="status">
                {firstIssue.message}
              </p>
            ) : null}
            {submissionError ? (
              <div className="checkout-alert" role="alert">
                <strong>{submissionError}</strong>
                <button onClick={() => setSubmissionError("")} type="button">
                  Try again
                </button>
              </div>
            ) : null}
            {requiresCustomerAccount ? (
              <div className="checkout-alert" role="alert">
                <strong>This account cannot place customer orders.</strong>
                <span>Switch to a customer account to place this order. Your cart and delivery details will be kept.</span>
              </div>
            ) : null}
            <button
              className="button button--primary checkout-place-order"
              disabled={
                switchingAccount ||
                (!requiresCustomerAccount && (submitting ||
                authStatus === "LOADING" ||
                (authStatus === "SIGNED_IN" && !checkoutValidation.valid)))
              }
              onClick={requiresCustomerAccount ? () => void switchToCustomerAccount() : placeOrder}
              type="button"
            >
              {switchingAccount
                ? "Switching account…"
                : requiresCustomerAccount
                  ? "Switch to customer account"
                : submitting
                ? "Placing order…"
                : authStatus === "SIGNED_IN"
                  ? `Place order for ${formatCartMoney(totals.finalTotalMinor)}`
                  : "Sign in to place order"}
            </button>
            <small className="checkout-demo-note">
              {demoPaymentsEnabled
                ? "Creates a restaurant order. Demo online payments are simulated immediately; Cash on Delivery requires no payment now."
                : "Creates a restaurant order. Online payment remains pending until a payment provider confirms it; Cash on Delivery requires no payment now."}
            </small>
          </aside>
        </div>
      </main>
      <AddressDialog
        address={editingAddress}
        onClose={() => setDialogOpen(false)}
        onSave={async (address) => {
          if (editingAddress) await updateAddress(address);
          else await addAddress(address);
          setDialogOpen(false);
        }}
        open={dialogOpen}
      />
    </CheckoutShell>
  );
}

function PaymentDetails({
  method,
  bankId,
  walletProvider,
  acknowledged,
  demoMode,
  onChange,
}: {
  method: PaymentMethod;
  bankId: string;
  walletProvider: string;
  acknowledged: boolean;
  demoMode: boolean;
  onChange: (details: {
    bankId?: string;
    walletProvider?: string;
    acknowledgedProviderHandoff?: boolean;
  }) => void;
}) {
  if (method === "COD")
    return (
      <p className="checkout-payment__note">
        Pay when your order arrives. No payment is processed now.
      </p>
    );
  if (method === "WALLET")
    return (
      <label className="checkout-field">
        <span>{demoMode ? "Demo wallet provider" : "Wallet provider"}</span>
        <select
          onChange={(event) => onChange({ walletProvider: event.target.value })}
          value={walletProvider}
        >
          <option value="">Select a wallet</option>
          <option value="provider-wallet-a">Demo Wallet A</option>
          <option value="provider-wallet-b">Demo Wallet B</option>
        </select>
      </label>
    );
  if (method === "NET_BANKING")
    return (
      <label className="checkout-field">
        <span>{demoMode ? "Demo bank" : "Bank"}</span>
        <select onChange={(event) => onChange({ bankId: event.target.value })} value={bankId}>
          <option value="">Select a bank</option>
          <option value="provider-bank-a">Demo Bank A</option>
          <option value="provider-bank-b">Demo Bank B</option>
        </select>
      </label>
    );
  return (
    <label className="checkout-check checkout-payment__ack">
      <input
        checked={acknowledged}
        onChange={(event) => onChange({ acknowledgedProviderHandoff: event.target.checked })}
        type="checkbox"
      />
      <span>
        <strong>
          {demoMode
            ? method === "UPI"
              ? "Confirm demo UPI payment"
              : "Confirm demo card payment"
            : method === "UPI"
              ? "Continue to secure UPI"
              : "Continue to secure card payment"}
        </strong>
        <small>
          {demoMode
            ? "This simulates a successful payment. No payment credentials or real money are used."
            : "Payment credentials are entered only on the configured provider’s secure surface, never in this application."}
        </small>
      </span>
    </label>
  );
}

function CheckoutShell({
  children,
  location,
  setLocation,
  query,
  setQuery,
  dietary,
  setDietary,
  onSearchSubmit,
}: {
  children: React.ReactNode;
  location: string;
  setLocation: (value: string) => void;
  query: string;
  setQuery: (value: string) => void;
  dietary: DietaryFilter;
  setDietary: (value: DietaryFilter) => void;
  onSearchSubmit: () => void;
}) {
  return (
    <div className="checkout-shell" id="top">
      <Header
        dietary={dietary}
        homeHref="/"
        location={location}
        onDietaryChange={setDietary}
        onLocationChange={setLocation}
        onQueryChange={setQuery}
        onSearchSubmit={onSearchSubmit}
        query={query}
      />
      {children}
      <Footer />
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Footer } from "@/features/discovery/components/footer";
import { Header } from "@/features/discovery/components/header";
import { formatCartMoney } from "@/services/cart-service";
import {
  DEMO_GUEST_ORDER_UPDATED_EVENT,
  getDemoGuestOrder,
  isDemoGuestOrderNumber,
  saveDemoGuestOrder,
} from "@/services/demo-guest-order-service";
import { reviewApiService } from "@/services/review-api-service";
import { useCheckout } from "@/state/checkout-state";
import type { DietaryFilter } from "@/types/discovery";
import type { OrderStatus } from "@/types/order";

export default function OrderConfirmationPage() {
  const { confirmation, hydrated } = useCheckout();
  const [location, setLocation] = useState("Indiranagar, Bengaluru");
  const [query, setQuery] = useState("");
  const [dietary, setDietary] = useState<DietaryFilter>("ALL");
  const [restaurantRating, setRestaurantRating] = useState(0);
  const [deliveryRating, setDeliveryRating] = useState(0);
  const [foodRatings, setFoodRatings] = useState<Record<string, number>>({});
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSaved, setReviewSaved] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [orderStatus, setOrderStatus] = useState<OrderStatus>(confirmation?.status ?? "PLACED");

  useEffect(() => {
    // Orders created before cross-dashboard sharing was introduced lived only
    // in this tab. Opening the confirmation now upgrades that order so the
    // restaurant and delivery workspaces can receive it.
    const demoOrder = getDemoGuestOrder();
    if (demoOrder) saveDemoGuestOrder(demoOrder);
    if (!confirmation) return;
    setOrderStatus(confirmation.status ?? "PLACED");
    if (!isDemoGuestOrderNumber(confirmation.orderNumber)) return;
    const refreshStatus = () => {
      const latest = getDemoGuestOrder();
      if (latest?.orderNumber === confirmation.orderNumber) setOrderStatus(latest.status);
    };
    refreshStatus();
    window.addEventListener(DEMO_GUEST_ORDER_UPDATED_EVENT, refreshStatus);
    return () => window.removeEventListener(DEMO_GUEST_ORDER_UPDATED_EVENT, refreshStatus);
  }, [confirmation]);

  return (
    <div className="confirmation-shell" id="top">
      <Header
        dietary={dietary}
        homeHref="/"
        location={location}
        onDietaryChange={setDietary}
        onLocationChange={setLocation}
        onQueryChange={setQuery}
        query={query}
      />
      <main className="confirmation-page">
        {!hydrated ? (
          <div className="confirmation-card" role="status">
            Loading order confirmation…
          </div>
        ) : !confirmation ? (
          <div className="confirmation-card confirmation-card--empty">
            <span>No active order</span>
            <h1>No order confirmation found.</h1>
            <p>Your cart has not been changed. Complete checkout to create an order.</p>
            <div>
              <Link className="button button--primary" href="/checkout">
                Return to checkout
              </Link>
              <Link className="button button--secondary" href="/cart">
                Review cart
              </Link>
            </div>
          </div>
        ) : (
          <div className="confirmation-card">
            <div aria-hidden="true" className="confirmation-card__check">
              ✓
            </div>
            <span className="confirmation-card__badge">
              {isDemoGuestOrderNumber(confirmation.orderNumber)
                ? "Demo order with live tracking preview"
                : "Database-backed restaurant order"}
            </span>
            <h1>Order placed</h1>
            <p className="confirmation-card__number">Order #{confirmation.orderNumber}</p>
            <p>
              {isDemoGuestOrderNumber(confirmation.orderNumber) ? (
                <>
                  Your demo order from <strong>{confirmation.merchant.name}</strong> is ready for
                  payment review and delivery tracking.
                </>
              ) : (
                <>
                  Your order from <strong>{confirmation.merchant.name}</strong> has been sent to the
                  restaurant.
                </>
              )}
            </p>
            <div className="confirmation-eta">
              <span>Estimated delivery</span>
              <strong>{confirmation.estimatedDeliveryTime}</strong>
            </div>
            <dl className="confirmation-details">
              <div>
                <dt>Merchant</dt>
                <dd>
                  {confirmation.merchant.name}
                  <small>{confirmation.merchant.businessType}</small>
                </dd>
              </div>
              <div>
                <dt>Delivery address</dt>
                <dd>
                  {confirmation.deliveryAddress.addressLine1}
                  <small>
                    {confirmation.deliveryAddress.city}, {confirmation.deliveryAddress.state}{" "}
                    {confirmation.deliveryAddress.postalCode}
                  </small>
                </dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>{confirmation.status ?? "PLACED"}</dd>
              </div>
              <div>
                <dt>Placed at</dt>
                <dd>
                  {confirmation.placedAt
                    ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(confirmation.placedAt))
                    : "Time unavailable"}
                  <small>Exact time the order was submitted.</small>
                </dd>
              </div>
              <div>
                <dt>Order</dt>
                <dd>
                  {confirmation.items.reduce((total, item) => total + item.quantity, 0)} items
                  <small>Your cart has been cleared for your next order.</small>
                </dd>
              </div>
              <div>
                <dt>Payment</dt>
                <dd>
                  {confirmation.paymentMethod.replace("_", " ")}
                  <small>{confirmation.paymentStatus.replaceAll("_", " ")}</small>
                </dd>
              </div>
              <div className="confirmation-details__total">
                <dt>Total</dt>
                <dd>{formatCartMoney(confirmation.totalMinor)}</dd>
              </div>
            </dl>
            <section aria-labelledby="confirmation-items-title" className="confirmation-warning">
              <h2 id="confirmation-items-title">Order summary</h2>
              {confirmation.items.map((item) => (
                <p key={item.id}>
                  <strong>
                    {item.quantity} × {item.name}
                  </strong>
                  {item.selectedCustomizations.length
                    ? ` · ${item.selectedCustomizations.map((option) => option.optionName).join(" · ")}`
                    : " · Standard preparation"}
                  {` · ${formatCartMoney(item.lineTotalMinor)}`}
                </p>
              ))}
              {confirmation.totals ? (
                <dl className="checkout-totals">
                  <div>
                    <dt>Subtotal</dt>
                    <dd>{formatCartMoney(confirmation.totals.subtotalMinor)}</dd>
                  </div>
                  <div>
                    <dt>Delivery fee</dt>
                    <dd>{formatCartMoney(confirmation.totals.deliveryFeeMinor)}</dd>
                  </div>
                  <div>
                    <dt>Platform fee</dt>
                    <dd>{formatCartMoney(confirmation.totals.platformFeeMinor)}</dd>
                  </div>
                  <div>
                    <dt>Tax</dt>
                    <dd>{formatCartMoney(confirmation.totals.taxMinor)}</dd>
                  </div>
                </dl>
              ) : null}
            </section>
            <div className="confirmation-warning">
              <strong>Payment status: {confirmation.paymentStatus.replaceAll("_", " ")}</strong>
              <p>
                {isDemoGuestOrderNumber(confirmation.orderNumber)
                  ? "This is a local demonstration. No restaurant order or payment has been created."
                  : "Order placement does not assert payment success. Online payment changes only after the server processes a verified provider event."}
              </p>
            </div>
            <section
              aria-labelledby="confirmation-next-steps-title"
              className="confirmation-warning"
            >
              <h2 id="confirmation-next-steps-title">Payment & delivery tracking</h2>
              <p>
                {confirmation.paymentMethod === "COD"
                  ? "Payment is due when the delivery partner arrives."
                  : confirmation.paymentStatus === "PAID"
                    ? "Your payment is confirmed by the provider."
                    : "Your payment is still being confirmed by the provider."}
              </p>
              <p>
                The restaurant will prepare your order and assign a delivery partner. Tracking
                updates will appear as soon as the partner accepts the delivery and shares a live
                location.
              </p>
              <div className="confirmation-actions">
                <Link
                  className="button button--primary"
                  href={`/orders/${confirmation.orderNumber}/tracking`}
                >
                  Track delivery partner
                </Link>
                <Link
                  className="button button--secondary"
                  href={`/orders/${confirmation.orderNumber}`}
                >
                  Review order & payment
                </Link>
              </div>
            </section>
            {orderStatus === "DELIVERED" ? (
              <section aria-labelledby="order-review-title" className="confirmation-review">
                <div>
                  <span className="confirmation-card__badge">AFTER DELIVERY</span>
                  <h2 id="order-review-title">Rate your experience</h2>
                  <p>
                    Give separate feedback for the restaurant and delivery partner after your order
                    arrives.
                  </p>
                </div>
                {reviewSaved ? (
                  <p className="confirmation-review__success" role="status">
                    Thanks — your restaurant and delivery feedback was saved to this order.
                  </p>
                ) : (
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (
                        !restaurantRating ||
                        !deliveryRating ||
                        confirmation.items.some((item) => !foodRatings[item.menuItemId]) ||
                        reviewSubmitting ||
                        isDemoGuestOrderNumber(confirmation.orderNumber)
                      )
                        return;
                      setReviewSubmitting(true);
                      setReviewError("");
                      reviewApiService
                        .submit(confirmation.orderNumber, {
                          restaurantRating,
                          deliveryRating,
                          foodRatings: confirmation.items.map((item) => ({ menuItemId: item.menuItemId, rating: foodRatings[item.menuItemId]! })),
                          comment: reviewComment.trim() || null,
                        })
                        .then(() => setReviewSaved(true))
                        .catch((error) =>
                          setReviewError(
                            error instanceof Error ? error.message : "Review could not be saved.",
                          ),
                        )
                        .finally(() => setReviewSubmitting(false));
                    }}
                  >
                    <fieldset>
                      <legend>Food items</legend>
                      {confirmation.items.map((item) => <div key={item.id}><span>{item.name}</span><div className="confirmation-review__stars">{[1, 2, 3, 4, 5].map((value) => <button aria-label={`${value} star${value === 1 ? "" : "s"} for ${item.name}`} className={value <= (foodRatings[item.menuItemId] ?? 0) ? "is-selected" : ""} key={`${item.menuItemId}-${value}`} onClick={() => setFoodRatings((current) => ({ ...current, [item.menuItemId]: value }))} type="button">★</button>)}</div></div>)}
                    </fieldset>
                    <fieldset>
                      <legend>Restaurant</legend>
                      <div className="confirmation-review__stars">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            aria-label={`${value} restaurant star${value > 1 ? "s" : ""}`}
                            className={value <= restaurantRating ? "is-selected" : ""}
                            key={`restaurant-${value}`}
                            onClick={() => setRestaurantRating(value)}
                            type="button"
                          >
                            ★
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <fieldset>
                      <legend>Delivery partner</legend>
                      <div className="confirmation-review__stars">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <button
                            aria-label={`${value} delivery star${value > 1 ? "s" : ""}`}
                            className={value <= deliveryRating ? "is-selected" : ""}
                            key={`delivery-${value}`}
                            onClick={() => setDeliveryRating(value)}
                            type="button"
                          >
                            ★
                          </button>
                        ))}
                      </div>
                    </fieldset>
                    <label className="confirmation-review__comment">
                      Comment (optional)
                      <textarea
                        maxLength={500}
                        onChange={(event) => setReviewComment(event.target.value)}
                        placeholder="Tell the restaurant and delivery partner what went well."
                        value={reviewComment}
                      />
                    </label>
                    <button
                      className="button button--primary"
                      disabled={
                        !restaurantRating ||
                        !deliveryRating ||
                        confirmation.items.some((item) => !foodRatings[item.menuItemId]) ||
                        reviewSubmitting ||
                        isDemoGuestOrderNumber(confirmation.orderNumber)
                      }
                      type="submit"
                    >
                      {reviewSubmitting ? "Saving…" : "Submit review"}
                    </button>
                    {isDemoGuestOrderNumber(confirmation.orderNumber) ? (
                      <p className="confirmation-review__notice">
                        Demo orders cannot create verified reviews. Complete a database-backed order
                        to leave feedback.
                      </p>
                    ) : null}
                    {reviewError ? (
                      <p className="auth-error" role="alert">
                        {reviewError}
                      </p>
                    ) : null}
                  </form>
                )}
              </section>
            ) : null}
            <div className="confirmation-actions">
              <Link className="button button--secondary" href="/orders">
                All orders
              </Link>
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}

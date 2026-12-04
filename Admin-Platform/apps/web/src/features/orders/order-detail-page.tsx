"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useState } from "react";
import { RemoteImage } from "@/components/ui/remote-image";
import { CancelOrderDialog } from "@/features/orders/components/cancel-order-dialog";
import { OrderShell } from "@/features/orders/components/order-shell";
import { OrderStatusBadge } from "@/features/orders/components/order-status";
import { StatusTimeline } from "@/features/orders/components/status-timeline";
import { formatCartMoney } from "@/services/cart-service";
import { canCancelOrder, isTerminalOrderStatus } from "@/services/order-service";
import { paymentApiService } from "@/services/payment-api-service";
import { REVIEW_UPDATED_EVENT, reviewApiService } from "@/services/review-api-service";
import { createSupportReport } from "@/services/support-report-service";
import { useCart } from "@/state/cart-state";
import { useOrders } from "@/state/order-state";

export function OrderDetailPage({ orderId }: { orderId: string }) {
  const router = useRouter();
  const { loading, getOrder, getTimeline, cancelOrder, reorder, refresh } = useOrders();
  const { replaceWithItem, restoreItem } = useCart();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [supportMessage, setSupportMessage] = useState("");
  const [supportOpen, setSupportOpen] = useState(false);
  const [supportCategory, setSupportCategory] = useState<"SUPPORT" | "ORDER_ISSUE">("SUPPORT");
  const [supportDetails, setSupportDetails] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [restaurantRating, setRestaurantRating] = useState(0);
  const [deliveryRating, setDeliveryRating] = useState(0);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewMessage, setReviewMessage] = useState("");
  const [reviewBusy, setReviewBusy] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const closeCancel = useCallback(() => setCancelOpen(false), []);
  const order = getOrder(orderId);
  useEffect(() => {
    if (!order?.cancellationAvailableUntil || !canCancelOrder(order.status, order.cancellationAvailableUntil, clock)) return;
    const timer = globalThis.setInterval(() => setClock(Date.now()), 1000);
    return () => globalThis.clearInterval(timer);
  }, [order?.cancellationAvailableUntil, order?.status, clock]);
  useEffect(() => {
    if (!order?.id || order.status !== "DELIVERED") return;
    reviewApiService.get(order.id).then((existing) => {
      if (!existing) return;
      setRestaurantRating(existing.restaurantRating);
      setDeliveryRating(existing.deliveryRating ?? 0);
      setReviewComment(existing.comment);
      setReviewMessage("Review already submitted for this order.");
    }).catch(() => undefined);
  }, [order?.id, order?.status]);

  if (loading)
    return (
      <OrderShell>
        <main className="order-detail-loading" aria-label="Loading order">
          <span className="skeleton" />
          <span className="skeleton" />
          <span className="skeleton" />
        </main>
      </OrderShell>
    );
  if (!order)
    return (
      <OrderShell>
        <main className="order-not-found">
          <div>
            <span>Order unavailable</span>
            <h1>We couldn’t find that order.</h1>
            <p>Check your order history or return to discovery.</p>
            <Link className="button button--primary" href="/orders">
              View all orders
            </Link>
          </div>
        </main>
      </OrderShell>
    );

  const timeline = getTimeline(order.id);
  const terminal = isTerminalOrderStatus(order.status);

  async function handleReorder() {
    if (!order) return;
    const cart = await reorder(order.id);
    const [first, ...rest] = cart.items;
    if (!first) return;
    replaceWithItem(first);
    for (const item of rest) restoreItem(item);
    router.push("/cart");
  }

  async function retryPayment() {
    if (!order) return;
    setPaymentBusy(true);
    setPaymentMessage("Preparing a new payment attempt…");
    try {
      const payment = await paymentApiService.initiate(order);
      setPaymentMessage(`Payment status: ${payment.normalizedStatus.replaceAll("_", " ")}.`);
      await refresh();
    } catch (error) {
      setPaymentMessage(error instanceof Error ? error.message : "Payment could not be retried.");
    } finally {
      setPaymentBusy(false);
    }
  }

  function submitSupportReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const currentOrder = order;
    if (!currentOrder) return;
    const message = supportDetails.trim();
    if (!message) return;
    createSupportReport({ orderId: currentOrder.id, orderNumber: currentOrder.orderNumber, category: supportCategory, message });
    setSupportDetails("");
    setSupportOpen(false);
    setSupportMessage("Report submitted. You can follow its status from Account overview.");
  }

  return (
    <OrderShell className="order-detail-shell">
      <main className="order-detail-page">
        <Link className="order-back" href="/orders">
          ← All orders
        </Link>
        <header className="order-detail-hero">
          <div className="order-detail-hero__image">
            <RemoteImage
              alt={order.merchant.imageAlt}
              fill
              priority
              sizes="(max-width: 760px) 100vw, 380px"
              src={order.merchant.image}
            />
          </div>
          <div>
            <span>
              {order.merchant.businessType} · {order.merchant.area}
            </span>
            <h1>{order.merchant.name}</h1>
            <p>
              Order #{order.orderNumber} · {order.placedAtLabel}
            </p>
            <p className="order-detail-hero__placed-time">
              Placed at {new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short" }).format(new Date(order.placedAt))}
            </p>
            <OrderStatusBadge status={order.status} />
            <div className="order-detail-hero__actions">
              {!terminal ? (
                <Link className="button button--primary" href={`/orders/${order.id}/tracking`}>
                  Track order
                </Link>
              ) : null}
              {order.status === "DELIVERED" ? (
                <button
                  className="button button--primary"
                  onClick={() => void handleReorder()}
                  type="button"
                >
                  Reorder
                </button>
              ) : null}
              {canCancelOrder(order.status, order.cancellationAvailableUntil, clock) ? (
                <button
                  className="button button--secondary"
                  onClick={() => setCancelOpen(true)}
                  type="button"
                >
                  Cancel order
                </button>
              ) : null}
              {order.status === "PLACED" || order.status === "ACCEPTED" || order.status === "PREPARING" ? (
                <small aria-live="polite">{canCancelOrder(order.status, order.cancellationAvailableUntil, clock) && order.cancellationAvailableUntil ? `Cancellation available for ${Math.max(0, Math.ceil((Date.parse(order.cancellationAvailableUntil) - clock) / 1000))}s` : "Cancellation window expired"}</small>
              ) : null}
            </div>
          </div>
        </header>
        {order.status === "CANCELLED" ? (
          <section className="order-cancelled-panel" aria-labelledby="cancelled-title">
            <span>Cancelled</span>
            <h2 id="cancelled-title">This order was cancelled.</h2>
            <dl>
              <div>
                <dt>Reason</dt>
                <dd>{order.cancellation?.reason}</dd>
              </div>
              <div>
                <dt>Cancelled</dt>
                <dd>{order.cancellation?.cancelledAtLabel}</dd>
              </div>
              <div>
                <dt>Payment state</dt>
                <dd>{order.paymentState.replaceAll("_", " ")}</dd>
              </div>
            </dl>
          </section>
        ) : (
          <section className="order-detail-section" aria-labelledby="timeline-title">
            <div className="order-section-title">
              <span>Order progress</span>
              <h2 id="timeline-title">Status timeline</h2>
            </div>
            <StatusTimeline events={timeline} />
          </section>
        )}
        <div className="order-detail-columns">
          <div className="order-detail-main">
            <section className="order-detail-section" aria-labelledby="ordered-items-title">
              <div className="order-section-title">
                <span>{order.items.length} item lines</span>
                <h2 id="ordered-items-title">Items</h2>
              </div>
              <ul className="order-detail-items">
                {order.items.map((item) => (
                  <li key={item.id}>
                    <div className="order-detail-item__image">
                      <RemoteImage alt={item.imageAlt} fill sizes="70px" src={item.image} />
                    </div>
                    <div>
                      <strong>{item.name}</strong>
                      <p>
                        {item.selectedCustomizations
                          .map((selection) => selection.optionName)
                          .join(" · ") || "Standard preparation"}
                      </p>
                      <small>
                        Qty {item.quantity} × {formatCartMoney(item.unitPriceMinor)}
                      </small>
                    </div>
                    <strong>{formatCartMoney(item.lineTotalMinor)}</strong>
                  </li>
                ))}
              </ul>
            </section>
            <section
              className="order-detail-section order-delivery-details"
              aria-labelledby="delivery-detail-title"
            >
              <div className="order-section-title">
                <span>Delivery</span>
                <h2 id="delivery-detail-title">Destination & instructions</h2>
              </div>
              <div>
                <span>Deliver to</span>
                <strong>
                  {order.deliveryAddress.label === "HOME" ? "Home" : order.deliveryAddress.label}
                </strong>
                <p>
                  {order.deliveryAddress.addressLine1}, {order.deliveryAddress.addressLine2}
                  <br />
                  {order.deliveryAddress.city}, {order.deliveryAddress.state}{" "}
                  {order.deliveryAddress.postalCode}
                </p>
              </div>
              <div>
                <span>Instructions</span>
                <strong>{order.deliveryInstructions}</strong>
                <p>Instructions are read-only after the order is placed.</p>
              </div>
            </section>
          </div>
          <aside className="order-detail-summary">
            <span>Payment & total</span>
            <h2>Order summary</h2>
            <dl>
              <div>
                <dt>Subtotal</dt>
                <dd>{formatCartMoney(order.totals.subtotalMinor)}</dd>
              </div>
              {order.totals.discountMinor ? (
                <div>
                  <dt>Discount</dt>
                  <dd>−{formatCartMoney(order.totals.discountMinor)}</dd>
                </div>
              ) : null}
              <div>
                <dt>Delivery fee</dt>
                <dd>
                  {order.totals.deliveryFeeMinor
                    ? formatCartMoney(order.totals.deliveryFeeMinor)
                    : "Free"}
                </dd>
              </div>
              <div>
                <dt>Platform fee</dt>
                <dd>{formatCartMoney(order.totals.platformFeeMinor)}</dd>
              </div>
              <div>
                <dt>Tax</dt>
                <dd>{formatCartMoney(order.totals.taxMinor)}</dd>
              </div>
              <div className="order-detail-summary__total">
                <dt>Total</dt>
                <dd>{formatCartMoney(order.totals.finalTotalMinor)}</dd>
              </div>
            </dl>
            <div className="order-payment-state">
              <span>{order.paymentMethod.replaceAll("_", " ")}</span>
              <strong>{order.paymentState.replaceAll("_", " ")}</strong>
            </div>
            {order.paymentState === "PAYMENT_FAILED" ||
            order.paymentState === "PAYMENT_CANCELLED" ? (
              <button disabled={paymentBusy} onClick={() => void retryPayment()} type="button">
                {paymentBusy ? "Preparing payment…" : "Retry payment"}
              </button>
            ) : null}
            {paymentMessage ? <small role="status">{paymentMessage}</small> : null}
            <section className="order-support" id="support">
              <h2>Need help?</h2>
              <p>
                Tell us what went wrong and keep track of every report from your account.
              </p>
              <button
                onClick={() => { setSupportCategory("SUPPORT"); setSupportOpen(true); setSupportMessage(""); }}
                type="button"
              >
                Contact support
              </button>
              <button
                onClick={() => { setSupportCategory("ORDER_ISSUE"); setSupportOpen(true); setSupportMessage(""); }}
                type="button"
              >
                Report an issue
              </button>
              {supportOpen ? (
                <form className="order-support__form" onSubmit={submitSupportReport}>
                  <label htmlFor="support-details">What do you need help with?</label>
                  <textarea id="support-details" required maxLength={500} value={supportDetails} onChange={(event) => setSupportDetails(event.target.value)} placeholder="Describe the issue so our team can help." />
                  <button type="submit">Submit report</button>
                </form>
              ) : null}
              {order.status === "DELIVERED" ? (
                <form className="order-review-form" onSubmit={(event) => { event.preventDefault(); if (!restaurantRating || !deliveryRating || reviewBusy || reviewMessage.includes("already")) return; setReviewBusy(true); setReviewMessage(""); reviewApiService.submit(order.id, { restaurantRating, deliveryRating, comment: reviewComment.trim() || null }).then(() => { window.dispatchEvent(new Event(REVIEW_UPDATED_EVENT)); setReviewMessage("Thanks — your review was saved."); }).catch((error) => setReviewMessage(error instanceof Error ? error.message : "Review could not be saved.")).finally(() => setReviewBusy(false)); }}>
                  <strong>Rate your order</strong>
                  <span>Restaurant</span>
                  <div className="confirmation-review__stars">{[1, 2, 3, 4, 5].map((value) => <button aria-label={`${value} restaurant star${value > 1 ? "s" : ""}`} className={value <= restaurantRating ? "is-selected" : ""} key={`detail-restaurant-${value}`} onClick={() => setRestaurantRating(value)} type="button">★</button>)}</div>
                  <span>Delivery partner</span>
                  <div className="confirmation-review__stars">{[1, 2, 3, 4, 5].map((value) => <button aria-label={`${value} delivery star${value > 1 ? "s" : ""}`} className={value <= deliveryRating ? "is-selected" : ""} key={`detail-delivery-${value}`} onClick={() => setDeliveryRating(value)} type="button">★</button>)}</div>
                  <textarea maxLength={500} onChange={(event) => setReviewComment(event.target.value)} placeholder="Optional feedback" value={reviewComment} />
                  <button disabled={!restaurantRating || !deliveryRating || reviewBusy || reviewMessage.includes("already")} type="submit">{reviewBusy ? "Saving…" : "Submit review"}</button>
                  {reviewMessage ? <small role="status">{reviewMessage}</small> : null}
                </form>
              ) : null}
              {supportMessage ? <small role="status">{supportMessage}</small> : null}
            </section>
          </aside>
        </div>
      </main>
      <CancelOrderDialog
        onClose={closeCancel}
        onConfirm={async (reason) => {
          await cancelOrder(order.id, reason);
          setCancelOpen(false);
        }}
        open={cancelOpen}
        paid={order.paymentState === "PAID"}
      />
    </OrderShell>
  );
}

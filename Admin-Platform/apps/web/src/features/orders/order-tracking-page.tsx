"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { OrderShell } from "@/features/orders/components/order-shell";
import { CancelOrderDialog } from "@/features/orders/components/cancel-order-dialog";
import { StatusTimeline } from "@/features/orders/components/status-timeline";
import { TrackingMap } from "@/features/orders/components/tracking-map";
import { formatCartMoney } from "@/services/cart-service";
import { customerOrderApiService } from "@/services/customer-order-api-service";
import { isDemoGuestOrder } from "@/services/demo-guest-order-service";
import { orderStatusDefinitions } from "@/services/mock-order-service";
import { canCancelOrder } from "@/services/order-service";
import { useOrders } from "@/state/order-state";
import type { DeliveryLocation } from "@/types/order";

const LOCATION_POLL_MS = 15_000;
const unavailableLocation: DeliveryLocation = { freshness: "UNAVAILABLE", recordedAt: null };

function locationUpdatedLabel(location: DeliveryLocation) {
  if (!location.recordedAt) return "No device location received";
  const seconds = Math.max(0, Math.round((Date.now() - Date.parse(location.recordedAt)) / 1000));
  if (seconds < 60) return `Updated ${seconds || 1} seconds ago`;
  const minutes = Math.floor(seconds / 60);
  return `Last updated ${minutes} minute${minutes === 1 ? "" : "s"} ago`;
}

export function OrderTrackingPage({ orderId }: { orderId: string }) {
  const { loading, getOrder, getTimeline, cancelOrder, refresh } = useOrders();
  const order = getOrder(orderId);
  const [location, setLocation] = useState<DeliveryLocation>(unavailableLocation);
  const [locationError, setLocationError] = useState("");
  const [locationNotice, setLocationNotice] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const closeCancel = useCallback(() => setCancelOpen(false), []);
  const previousRecordedAt = useRef<string | null>(null);
  useEffect(() => {
    if (!order?.cancellationAvailableUntil || !canCancelOrder(order.status, order.cancellationAvailableUntil, clock)) return;
    const timer = globalThis.setInterval(() => setClock(Date.now()), 1000);
    return () => globalThis.clearInterval(timer);
  }, [order?.cancellationAvailableUntil, order?.status, clock]);

  const refreshLocation = useCallback(async () => {
    if (!order || !["ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(order.status)) {
      setLocation(unavailableLocation);
      return;
    }
    if (isDemoGuestOrder(order)) {
      const sharedLocation = order.demoDelivery?.location;
      const demoLocation: DeliveryLocation = {
        freshness: sharedLocation?.freshness ?? "LIVE",
        recordedAt: sharedLocation?.recordedAt ?? new Date().toISOString(),
        latitude: sharedLocation?.latitude ?? 12.9352,
        longitude: sharedLocation?.longitude ?? 77.6245,
        accuracy: sharedLocation?.accuracy ?? 18,
      };
      setLocation(demoLocation);
      setLocationError("");
      setLocationNotice(
        order.demoDelivery
          ? `${order.demoDelivery.displayName} is sharing a live location.`
          : "A delivery partner will appear here after the restaurant assigns one.",
      );
      return;
    }
    try {
      const next = await customerOrderApiService.location(order.id);
      if (next.recordedAt && next.recordedAt !== previousRecordedAt.current) {
        const hasCoordinates = typeof next.latitude === "number" && typeof next.longitude === "number";
        setLocationNotice(
          hasCoordinates
            ? `Courier location updated · ${next.latitude!.toFixed(5)}, ${next.longitude!.toFixed(5)}`
            : "Courier location sharing is now active.",
        );
        previousRecordedAt.current = next.recordedAt;
      }
      setLocation(next);
      setLocationError("");
    } catch {
      setLocationError("Location is temporarily unavailable.");
    }
  }, [order]);

  useEffect(() => {
    if (!order || !["ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(order.status)) return;
    void refreshLocation();
    const timer = globalThis.setInterval(() => {
      if (document.visibilityState === "visible") void refreshLocation();
    }, LOCATION_POLL_MS);
    const visible = () => {
      if (document.visibilityState === "visible") void refreshLocation();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      globalThis.clearInterval(timer);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [order, refreshLocation]);
  if (loading)
    return (
      <OrderShell className="tracking-shell">
        <main className="tracking-loading" aria-label="Loading order status" aria-live="polite">
          <span className="skeleton tracking-loading__map" />
          <span className="skeleton" />
          <span className="skeleton" />
        </main>
      </OrderShell>
    );
  if (!order)
    return (
      <OrderShell className="tracking-shell">
        <main className="order-not-found">
          <div>
            <span>Order status unavailable</span>
            <h1>We couldn’t find that order.</h1>
            <p>Only the authenticated customer can view this order.</p>
            <Link className="button button--primary" href="/orders">
              View your orders
            </Link>
          </div>
        </main>
      </OrderShell>
    );

  const definition = orderStatusDefinitions[order.status];
  return (
    <OrderShell className="tracking-shell">
      <main className="tracking-page">
        <div className="tracking-topbar">
          <Link href={`/orders/${order.id}`}>← Order details</Link>
          <span>Order #{order.orderNumber}</span>
        </div>
        <div className="tracking-layout">
          <div className="tracking-main">
            <section aria-live="polite" className="tracking-status-card">
              <div>
                <span>Restaurant status</span>
                <h1>{definition.headline}</h1>
                <p>{definition.message}</p>
              </div>
              <div className="tracking-eta">
                <span>Current state</span>
                <strong>{order.status.replaceAll("_", " ")}</strong>
                <button
                  onClick={() => void Promise.all([refresh(), refreshLocation()])}
                  type="button"
                >
                  Refresh status
                </button>
                {canCancelOrder(order.status, order.cancellationAvailableUntil, clock) ? (
                  <button
                    className="button button--secondary"
                    onClick={() => setCancelOpen(true)}
                    type="button"
                  >
                    Cancel order
                  </button>
                ) : null}
                {order.status === "PLACED" || order.status === "ACCEPTED" || order.status === "PREPARING" ? <small aria-live="polite">{canCancelOrder(order.status, order.cancellationAvailableUntil, clock) && order.cancellationAvailableUntil ? `Cancellation available for ${Math.max(0, Math.ceil((Date.parse(order.cancellationAvailableUntil) - clock) / 1000))}s` : "Cancellation window expired"}</small> : null}
              </div>
            </section>
            <section className="tracking-location-state" aria-live="polite">
              <div>
                <span>Courier location</span>
                <strong>{locationError || location.freshness.replaceAll("_", " ")}</strong>
              </div>
              <p>{locationUpdatedLabel(location)}</p>
              {location.accuracy ? (
                <small>Accuracy approximately {location.accuracy} m</small>
              ) : null}
              {locationNotice ? (
                <p className="tracking-live-notice" role="status">
                  {locationNotice}
                </p>
              ) : null}
            </section>
            <TrackingMap location={location} />
            <section className="tracking-timeline-card" aria-labelledby="tracking-timeline-title">
              <span>Restaurant lifecycle</span>
              <h2 id="tracking-timeline-title">Order timeline</h2>
              <StatusTimeline compact events={getTimeline(order.id)} />
            </section>
          </div>
          <aside className="tracking-sidebar">
            <section>
              <span>Order summary</span>
              <h2>{order.merchant.name}</h2>
              <p>
                {order.items.reduce((total, item) => total + item.quantity, 0)} items ·{" "}
                {formatCartMoney(order.totals.finalTotalMinor)}
              </p>
              <strong>
                {order.paymentMethod.replaceAll("_", " ")} ·{" "}
                {order.paymentState.replaceAll("_", " ")}
              </strong>
              <Link href={`/orders/${order.id}`}>View order details</Link>
            </section>
            <section>
              <span>Delivering to</span>
              <h2>{order.deliveryAddress.label}</h2>
              <p>
                {order.deliveryAddress.addressLine1}, {order.deliveryAddress.city}
              </p>
              <strong>{order.deliveryInstructions}</strong>
            </section>
            {order.demoDelivery ? (
              <section>
                <span>Delivery partner</span>
                <h2>{order.demoDelivery.displayName}</h2>
                <p>{order.demoDelivery.status.replaceAll("_", " ")}</p>
                <strong>
                  {order.demoDelivery.location?.freshness === "LIVE"
                    ? "Live location shared"
                    : "Location will appear when sharing starts"}
                </strong>
              </section>
            ) : null}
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

"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { OrderCard } from "@/features/orders/components/order-card";
import { OrderShell } from "@/features/orders/components/order-shell";
import { isTerminalOrderStatus } from "@/services/order-service";
import { useCart } from "@/state/cart-state";
import { useOrders } from "@/state/order-state";
import type { CustomerOrder, OrderHistoryFilter } from "@/types/order";

const filters: { id: OrderHistoryFilter; label: string }[] = [
  { id: "ALL", label: "All" },
  { id: "ACTIVE", label: "Active" },
  { id: "DELIVERED", label: "Delivered" },
  { id: "CANCELLED", label: "Cancelled" },
];

export function OrdersPage() {
  const router = useRouter();
  const { orders, loading, error, refresh, reorder } = useOrders();
  const { replaceWithItem, restoreItem } = useCart();
  const [filter, setFilter] = useState<OrderHistoryFilter>("ALL");
  const [message, setMessage] = useState("");
  const visible = useMemo(
    () =>
      orders.filter(
        (order) =>
          filter === "ALL" ||
          (filter === "ACTIVE" && !isTerminalOrderStatus(order.status)) ||
          order.status === filter,
      ),
    [filter, orders],
  );
  const active = visible.filter((order) => !isTerminalOrderStatus(order.status));
  const past = visible.filter((order) => isTerminalOrderStatus(order.status));

  async function handleReorder(order: CustomerOrder) {
    const cart = await reorder(order.id);
    const [first, ...rest] = cart.items;
    if (!first) return;
    replaceWithItem(first);
    for (const item of rest) restoreItem(item);
    setMessage(`${order.merchant.name} items are ready in your cart.`);
    router.push("/cart");
  }

  return (
    <OrderShell>
      <main className="orders-page">
        <div className="orders-heading">
          <div>
            <span>Customer orders</span>
            <h1>Your orders</h1>
            <p>Track active deliveries or revisit completed orders.</p>
          </div>
          <a href="/discover">Order something new</a>
        </div>
        <nav aria-label="Filter orders" className="orders-filters">
          {filters.map((item) => (
            <button
              aria-pressed={filter === item.id}
              key={item.id}
              onClick={() => setFilter(item.id)}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </nav>
        {message ? (
          <p className="orders-toast" role="status">
            {message}
          </p>
        ) : null}
        {loading ? (
          <div
            aria-label="Loading orders"
            aria-live="polite"
            className="orders-loading"
            role="status"
          >
            <span className="skeleton" />
            <span className="skeleton" />
            <span className="skeleton" />
          </div>
        ) : error ? (
          <div className="orders-error" role="alert">
            <h2>Orders are temporarily unavailable.</h2>
            <p>{error}</p>
            <button className="button button--primary" onClick={() => void refresh()} type="button">
              Try again
            </button>
          </div>
        ) : !visible.length ? (
          <div className="orders-empty">
            <h2>No orders in this view</h2>
            <p>Choose another filter or explore nearby food.</p>
            <a className="button button--primary" href="/discover">
              Explore restaurants
            </a>
          </div>
        ) : (
          <div className="orders-sections">
            {active.length ? (
              <section aria-labelledby="active-orders">
                <div className="orders-section-heading">
                  <h2 id="active-orders">Active orders</h2>
                  <span>{active.length}</span>
                </div>
                <div className="orders-grid">
                  {active.map((order) => (
                    <OrderCard key={order.id} onReorder={handleReorder} order={order} />
                  ))}
                </div>
              </section>
            ) : null}
            {past.length ? (
              <section aria-labelledby="past-orders">
                <div className="orders-section-heading">
                  <h2 id="past-orders">Past orders</h2>
                  <span>{past.length}</span>
                </div>
                <div className="orders-grid">
                  {past.map((order) => (
                    <OrderCard key={order.id} onReorder={handleReorder} order={order} />
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </main>
    </OrderShell>
  );
}

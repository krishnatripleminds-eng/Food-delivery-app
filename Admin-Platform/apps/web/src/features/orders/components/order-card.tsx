import Link from "next/link";
import { RemoteImage } from "@/components/ui/remote-image";
import { OrderStatusBadge } from "@/features/orders/components/order-status";
import { formatCartMoney } from "@/services/cart-service";
import {
  isTerminalOrderStatus,
  orderDetailHref,
  orderTrackingHref,
} from "@/services/order-service";
import type { CustomerOrder } from "@/types/order";

export function OrderCard({
  order,
  onReorder,
}: {
  order: CustomerOrder;
  onReorder: (order: CustomerOrder) => void;
}) {
  const active = !isTerminalOrderStatus(order.status);
  const itemCount = order.items.reduce((total, item) => total + item.quantity, 0);
  return (
    <article className="order-card">
      <div className="order-card__image">
        <RemoteImage
          alt={order.merchant.imageAlt}
          fill
          priority
          sizes="(max-width: 760px) 110px, 150px"
          src={order.merchant.image}
        />
      </div>
      <div className="order-card__body">
        <div className="order-card__top">
          <div>
            <span>{order.merchant.businessType}</span>
            <h2>{order.merchant.name}</h2>
          </div>
          <OrderStatusBadge status={order.status} />
        </div>
        <p className="order-card__number">
          Order #{order.orderNumber} · {order.placedAtLabel}
        </p>
        <p className="order-card__placed-time">
          Placed {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(order.placedAt))}
        </p>
        <p className="order-card__items">
          {order.items.map((item) => `${item.quantity}× ${item.name}`).join(" · ")}
        </p>
        <div className="order-card__facts">
          <strong>
            {itemCount} {itemCount === 1 ? "item" : "items"} ·{" "}
            {formatCartMoney(order.totals.finalTotalMinor)}
          </strong>
          {active ? (
            <span>Estimated delivery {order.estimatedDeliveryTime}</span>
          ) : (
            <span>{order.updatedAtLabel}</span>
          )}
        </div>
        <div className="order-card__actions">
          <Link
            className={active ? "button button--primary" : "button button--secondary"}
            href={active ? orderTrackingHref(order.id) : orderDetailHref(order.id)}
          >
            {active ? "Track order" : "View order"}
          </Link>
          {!active ? (
            <button
              className="button button--secondary"
              onClick={() => onReorder(order)}
              type="button"
            >
              Reorder
            </button>
          ) : (
            <Link className="order-card__details" href={orderDetailHref(order.id)}>
              View details
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

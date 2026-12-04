import type { CartState, CartTotals } from "@/types/cart";
import type { CheckoutState } from "@/types/checkout";
import type { CustomerOrder, DemoDeliveryAssignment, OrderStatus } from "@/types/order";
import { canCancelOrder } from "@/services/order-service";

const GUEST_ORDER_STORAGE_KEY = "food-delivery-demo-guest-order-v1";
const GUEST_ORDER_PREFIX = "DEMO-GUEST-";
export const DEMO_GUEST_ORDER_UPDATED_EVENT = "food-delivery-demo-guest-order-updated";

function saveDemoGuestOrderLocally(order: CustomerOrder) {
  const serialized = JSON.stringify(order);
  const changed = window.localStorage.getItem(GUEST_ORDER_STORAGE_KEY) !== serialized;
  window.localStorage.setItem(GUEST_ORDER_STORAGE_KEY, serialized);
  window.sessionStorage.setItem(GUEST_ORDER_STORAGE_KEY, JSON.stringify(order));
  if (changed) window.dispatchEvent(new Event(DEMO_GUEST_ORDER_UPDATED_EVENT));
}

export function isDemoGuestOrder(order: CustomerOrder | null | undefined) {
  return Boolean(order?.id.startsWith("demo-guest-"));
}

export function isDemoGuestOrderNumber(orderNumber: string | null | undefined) {
  return Boolean(orderNumber?.startsWith(GUEST_ORDER_PREFIX));
}

export function getDemoGuestOrder(): CustomerOrder | null {
  if (typeof window === "undefined") return null;
  try {
    // Local storage makes a demo order visible to the restaurant and delivery
    // workspaces opened in another tab. Keep the session fallback so orders
    // made before this change remain readable in the originating customer tab.
    const stored =
      window.localStorage.getItem(GUEST_ORDER_STORAGE_KEY) ??
      window.sessionStorage.getItem(GUEST_ORDER_STORAGE_KEY);
    if (!stored) return null;
    const order = JSON.parse(stored) as CustomerOrder;
    return isDemoGuestOrder(order) ? order : null;
  } catch {
    return null;
  }
}

export function createDemoGuestOrder(
  cart: CartState,
  checkout: CheckoutState,
  totals: CartTotals,
): CustomerOrder {
  const address = checkout.addresses.find((item) => item.id === checkout.selectedAddressId);
  const firstItem = cart.items[0];
  if (!address || !firstItem || !checkout.paymentMethod) {
    throw new Error("Add an item, delivery address, and payment method to continue.");
  }

  const timestamp = Date.now();
  const order: CustomerOrder = {
    id: `demo-guest-${timestamp}`,
    orderNumber: `${GUEST_ORDER_PREFIX}${String(timestamp).slice(-6)}`,
    merchant: {
      id: cart.merchantId ?? firstItem.merchantId,
      name: cart.merchantName ?? firstItem.merchantName,
      businessType: firstItem.merchantBusinessType,
      image: firstItem.image,
      imageAlt: firstItem.imageAlt,
      area: address.city,
    },
    items: structuredClone(cart.items),
    // The restaurant controls acceptance and preparation before a courier is
    // assigned, exactly as it would in the normal operational flow.
    status: "PLACED",
    placedAt: new Date(timestamp).toISOString(),
    cancellationAvailableUntil: new Date(timestamp + 10 * 60_000).toISOString(),
    placedAtLabel: "Just now",
    updatedAtLabel: "Awaiting restaurant acceptance",
    estimatedDeliveryTime: "25–35 min",
    deliveryAddress: structuredClone(address),
    deliveryInstructions: checkout.deliveryInstructions,
    paymentMethod: checkout.paymentMethod,
    paymentState: checkout.paymentMethod === "COD" ? "PAYMENT_NOT_REQUIRED" : "PAID",
    totals: structuredClone(totals),
  };

  saveDemoGuestOrder(order);
  return order;
}

export function saveDemoGuestOrder(order: CustomerOrder) {
  saveDemoGuestOrderLocally(order);
  // Browser storage is origin-scoped. Persist the local demo order through the
  // app server as well so localhost and 127.0.0.1 dashboards stay connected.
  void fetch("/api/demo/orders/active", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(order),
  }).catch(() => undefined);
}

export async function syncDemoGuestOrder() {
  try {
    const response = await fetch("/api/demo/orders/active", { cache: "no-store" });
    if (!response.ok) return getDemoGuestOrder();
    const payload = (await response.json()) as { order?: CustomerOrder | null };
    const sharedOrder = payload.order ?? null;
    if (!sharedOrder || !isDemoGuestOrder(sharedOrder)) {
      const localOrder = getDemoGuestOrder();
      // Republish an existing browser order after a local dev-server restart.
      if (localOrder) saveDemoGuestOrder(localOrder);
      return localOrder;
    }
    saveDemoGuestOrderLocally(sharedOrder);
    return sharedOrder;
  } catch {
    return getDemoGuestOrder();
  }
}

const demoStatusLabels: Record<OrderStatus, string> = {
  PLACED: "Awaiting restaurant acceptance",
  ACCEPTED: "Restaurant accepted your order",
  PREPARING: "Restaurant is preparing your order",
  READY_FOR_PICKUP: "Order is ready for delivery partner assignment",
  ASSIGNED: "Delivery partner assigned",
  ARRIVED_AT_RESTAURANT: "Delivery partner arrived at the restaurant",
  PICKED_UP: "Delivery partner picked up your order",
  OUT_FOR_DELIVERY: "Delivery partner is on the way",
  ARRIVED_NEAR_CUSTOMER: "Delivery partner is near your address",
  DELIVERED: "Order delivered",
  REJECTED: "Restaurant could not accept this order",
  CANCELLED: "Order cancelled",
};

function updateDemoGuestOrder(
  orderNumber: string,
  updater: (order: CustomerOrder) => CustomerOrder,
) {
  const order = getDemoGuestOrder();
  if (!order || order.orderNumber !== orderNumber) return null;
  const updated = updater(order);
  saveDemoGuestOrder(updated);
  return updated;
}

export function updateDemoGuestOrderStatus(orderNumber: string, status: OrderStatus) {
  return updateDemoGuestOrder(orderNumber, (order) => ({
    ...order,
    status,
    updatedAtLabel: demoStatusLabels[status],
    deliveredAtLabel: status === "DELIVERED" ? "Just now" : order.deliveredAtLabel,
  }));
}

export function cancelDemoGuestOrder(orderNumber: string, reason: string) {
  return updateDemoGuestOrder(orderNumber, (order) => {
    if (!canCancelOrder(order.status, order.cancellationAvailableUntil)) throw new Error("This order can no longer be cancelled.");
    return {
    ...order,
    status: "CANCELLED",
    updatedAtLabel: "Order cancelled by customer",
    cancellation: {
      reason,
      cancelledAtLabel: "Just now",
    },
    };
  });
}

export function assignDemoGuestOrder(
  orderNumber: string,
  partner: Pick<DemoDeliveryAssignment, "deliveryPartnerId" | "displayName">,
) {
  return updateDemoGuestOrder(orderNumber, (order) => ({
    ...order,
    status: "ASSIGNED",
    updatedAtLabel: `${partner.displayName} was assigned to your delivery`,
    demoDelivery: {
      assignmentId: `demo-assignment-${order.id}`,
      ...partner,
      status: "ASSIGNED",
      assignedAt: new Date().toISOString(),
    },
  }));
}

export function updateDemoDeliveryProgress(
  orderNumber: string,
  status: DemoDeliveryAssignment["status"],
) {
  return updateDemoGuestOrder(orderNumber, (order) => {
    if (!order.demoDelivery) return order;
    return {
      ...order,
      status,
      updatedAtLabel: demoStatusLabels[status],
      deliveredAtLabel: status === "DELIVERED" ? "Just now" : order.deliveredAtLabel,
      demoDelivery: { ...order.demoDelivery, status },
    };
  });
}

export function shareDemoDeliveryLocation(orderNumber: string) {
  return updateDemoGuestOrder(orderNumber, (order) => {
    if (!order.demoDelivery) return order;
    return {
      ...order,
      demoDelivery: {
        ...order.demoDelivery,
        location: {
          latitude: 12.9658,
          longitude: 77.6381,
          accuracy: 18,
          recordedAt: new Date().toISOString(),
          freshness: "LIVE",
        },
      },
    };
  });
}

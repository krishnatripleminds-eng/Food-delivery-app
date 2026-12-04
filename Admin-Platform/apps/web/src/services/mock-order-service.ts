import { mockLandingDiscoveryData } from "@/data/mock/discovery";
import { mockMerchantMenus } from "@/data/mock/merchant-details";
import { calculateCartTotals, createCartItem, emptyCart } from "@/services/cart-service";
import { initialMockAddresses } from "@/services/mock-checkout-service";
import { canCancelOrder, type OrderService } from "@/services/order-service";
import type { CartState } from "@/types/cart";
import type { Merchant } from "@/types/discovery";
import type { MenuItem } from "@/types/merchant-detail";
import type {
  CustomerOrder,
  OrderStatus,
  OrderStatusDefinition,
  OrderTimelineEvent,
} from "@/types/order";

export const orderStatusDefinitions: Record<OrderStatus, OrderStatusDefinition> = {
  PLACED: {
    status: "PLACED",
    label: "Order placed",
    headline: "Order placed",
    message: "Your order has been sent to the restaurant.",
    terminal: false,
    trackable: false,
  },
  ACCEPTED: {
    status: "ACCEPTED",
    label: "Restaurant accepted",
    headline: "Order accepted",
    message: "The restaurant accepted your order.",
    terminal: false,
    trackable: false,
  },
  PREPARING: {
    status: "PREPARING",
    label: "Preparing your order",
    headline: "Preparing your order",
    message: "Your food is being prepared.",
    terminal: false,
    trackable: true,
  },
  READY_FOR_PICKUP: {
    status: "READY_FOR_PICKUP",
    label: "Ready for pickup",
    headline: "Your order is ready for pickup",
    message: "Your order is ready for pickup.",
    terminal: false,
    trackable: true,
  },
  ASSIGNED: {
    status: "ASSIGNED",
    label: "Partner assigned",
    headline: "A delivery partner is assigned",
    message: "Your delivery partner is heading to the restaurant.",
    terminal: false,
    trackable: true,
  },
  ARRIVED_AT_RESTAURANT: {
    status: "ARRIVED_AT_RESTAURANT",
    label: "At the restaurant",
    headline: "Your partner is at the restaurant",
    message: "Your delivery partner has arrived at the restaurant.",
    terminal: false,
    trackable: true,
  },
  PICKED_UP: {
    status: "PICKED_UP",
    label: "Picked up",
    headline: "Your order has been picked up",
    message: "Your order has been picked up.",
    terminal: false,
    trackable: true,
  },
  OUT_FOR_DELIVERY: {
    status: "OUT_FOR_DELIVERY",
    label: "Out for delivery",
    headline: "Your order is on the way",
    message: "Your delivery partner is on the way.",
    terminal: false,
    trackable: true,
  },
  ARRIVED_NEAR_CUSTOMER: {
    status: "ARRIVED_NEAR_CUSTOMER",
    label: "Arriving soon",
    headline: "Arriving soon",
    message: "Your order is arriving soon.",
    terminal: false,
    trackable: true,
  },
  DELIVERED: {
    status: "DELIVERED",
    label: "Delivered",
    headline: "Delivered",
    message: "Your order has been delivered.",
    terminal: true,
    trackable: false,
  },
  REJECTED: {
    status: "REJECTED",
    label: "Rejected",
    headline: "Order not accepted",
    message: "The restaurant could not accept this order.",
    terminal: true,
    trackable: false,
  },
  CANCELLED: {
    status: "CANCELLED",
    label: "Cancelled",
    headline: "Order cancelled",
    message: "This order was cancelled.",
    terminal: true,
    trackable: false,
  },
};

export const canonicalOrderFlow: readonly OrderStatus[] = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "READY_FOR_PICKUP",
  "ASSIGNED",
  "ARRIVED_AT_RESTAURANT",
  "PICKED_UP",
  "OUT_FOR_DELIVERY",
  "ARRIVED_NEAR_CUSTOMER",
  "DELIVERED",
];

function required<T>(value: T | undefined, label: string): T {
  if (!value) throw new Error(`Missing order fixture: ${label}`);
  return value;
}

function merchant(id: string) {
  return required(
    mockLandingDiscoveryData.merchants.find((candidate) => candidate.id === id),
    id,
  );
}

function orderItem(merchantValue: Merchant, quantity = 1) {
  const menu = required(mockMerchantMenus[merchantValue.id], `${merchantValue.id} menu`);
  const item = required(
    menu.items.find((candidate) => !candidate.customizationGroups.some((group) => group.required)),
    `${merchantValue.id} standard item`,
  );
  return createCartItem(item as MenuItem, merchantValue, quantity, {});
}

function buildOrder(
  id: string,
  merchantValue: Merchant,
  status: OrderStatus,
  options: {
    quantity?: number;
    paymentMethod?: CustomerOrder["paymentMethod"];
    instructions?: string;
  } = {},
): CustomerOrder {
  const items = [orderItem(merchantValue, options.quantity ?? 1)];
  const cart: CartState = {
    ...emptyCart,
    merchantId: merchantValue.id,
    merchantName: merchantValue.name,
    items,
  };
  const totals = calculateCartTotals(cart);
  return {
    id,
    orderNumber: id.toLocaleUpperCase(),
    merchant: {
      id: merchantValue.id,
      name: merchantValue.name,
      businessType: merchantValue.businessType,
      image: merchantValue.image,
      imageAlt: merchantValue.imageAlt,
      area: merchantValue.area,
    },
    items,
    status,
    placedAt: "2026-09-30T14:10:00+05:30",
    placedAtLabel:
      status === "DELIVERED" || status === "CANCELLED" ? "29 Sep, 8:12 PM" : "Today, 2:10 PM",
    updatedAtLabel: status === "DELIVERED" ? "Delivered 29 Sep, 8:42 PM" : "Updated moments ago",
    deliveredAtLabel: status === "DELIVERED" ? "29 Sep, 8:42 PM" : undefined,
    estimatedDeliveryTime: status === "ARRIVED_NEAR_CUSTOMER" ? "Arriving soon" : "25–35 min",
    deliveryAddress: structuredClone(required(initialMockAddresses[0], "home address")),
    deliveryInstructions: options.instructions ?? "Leave at the door",
    paymentMethod: options.paymentMethod ?? "UPI",
    paymentState: options.paymentMethod === "COD" ? "PAYMENT_NOT_REQUIRED" : "PAID",
    totals,
    cancellation:
      status === "CANCELLED"
        ? { reason: "Changed my mind", cancelledAtLabel: "29 Sep, 8:14 PM" }
        : undefined,
  };
}

export const mockOrders: CustomerOrder[] = [
  buildOrder("DEMO-10482", merchant("merchant-spice-garden"), "PREPARING", { quantity: 2 }),
  buildOrder("DEMO-10483", merchant("merchant-regency"), "ASSIGNED", { paymentMethod: "CARD" }),
  buildOrder("DEMO-10484", merchant("merchant-stone-oven"), "OUT_FOR_DELIVERY", {
    quantity: 2,
    paymentMethod: "COD",
    instructions: "Call when arriving",
  }),
  buildOrder("DEMO-10485", merchant("merchant-citrus-cafe"), "ARRIVED_NEAR_CUSTOMER"),
  buildOrder("DEMO-10486", merchant("merchant-green-table"), "DELIVERED", { quantity: 2 }),
  buildOrder("DEMO-10487", merchant("merchant-coastal-catch"), "CANCELLED", {
    paymentMethod: "CARD",
  }),
];

export function getOrderById(orders: CustomerOrder[], orderId: string) {
  return (
    orders.find(
      (order) =>
        order.id.toLocaleLowerCase() === orderId.toLocaleLowerCase() ||
        order.orderNumber.toLocaleLowerCase() === orderId.toLocaleLowerCase(),
    ) ?? null
  );
}

export function timelineForOrder(
  order: CustomerOrder,
  lifecycle: readonly OrderStatus[] = canonicalOrderFlow,
): OrderTimelineEvent[] {
  if (order.status === "CANCELLED" || order.status === "REJECTED") {
    return [
      {
        status: "PLACED",
        label: "Order placed",
        description: orderStatusDefinitions.PLACED.message,
        timestamp: order.placedAtLabel,
        state: "COMPLETE",
      },
      {
        status: order.status,
        label: orderStatusDefinitions[order.status].label,
        description: orderStatusDefinitions[order.status].message,
        timestamp: order.updatedAtLabel,
        state: "CURRENT",
      },
    ];
  }
  const currentIndex = lifecycle.indexOf(order.status);
  return lifecycle.map((status, index) => ({
    status,
    label: orderStatusDefinitions[status].label,
    description: orderStatusDefinitions[status].message,
    timestamp:
      index === 0 ? order.placedAtLabel : index === currentIndex ? order.updatedAtLabel : undefined,
    state: index < currentIndex ? "COMPLETE" : index === currentIndex ? "CURRENT" : "UPCOMING",
  }));
}

export function cancelMockOrder(order: CustomerOrder, reason: string): CustomerOrder {
  if (!canCancelOrder(order.status, order.cancellationAvailableUntil)) throw new Error("This order can no longer be cancelled.");
  if (!reason.trim()) throw new Error("Choose a cancellation reason.");
  return {
    ...order,
    status: "CANCELLED",
    updatedAtLabel: "Cancelled just now",
    paymentState: order.paymentState === "PAID" ? "REFUND_POLICY_APPLIES" : order.paymentState,
    cancellation: { reason, cancelledAtLabel: "Just now" },
  };
}

export function reorderCartForOrder(order: CustomerOrder): CartState {
  return {
    ...emptyCart,
    merchantId: order.merchant.id,
    merchantName: order.merchant.name,
    items: structuredClone(order.items),
  };
}

export const mockOrderService: OrderService = {
  async getOrders() {
    await new Promise((resolve) => globalThis.setTimeout(resolve, 120));
    return structuredClone(mockOrders);
  },
  async getOrder(orderId) {
    return structuredClone(getOrderById(mockOrders, orderId));
  },
  async getOrderTimeline(orderId) {
    const order = getOrderById(mockOrders, orderId);
    return order ? timelineForOrder(order) : [];
  },
  async cancelOrder({ orderId, reason }) {
    const order = getOrderById(mockOrders, orderId);
    if (!order) throw new Error("Order not found.");
    return cancelMockOrder(order, reason);
  },
  async reorder(orderId) {
    const order = getOrderById(mockOrders, orderId);
    if (!order) throw new Error("Order not found.");
    return {
      status: "READY",
      cart: reorderCartForOrder(order),
      message: `${order.items.length} item line added to your cart.`,
    };
  },
};

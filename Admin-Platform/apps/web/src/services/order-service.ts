import type {
  CancelOrderInput,
  CustomerOrder,
  OrderStatus,
  OrderTimelineEvent,
  ReorderResult,
} from "@/types/order";

export interface OrderService {
  getOrders(): Promise<CustomerOrder[]>;
  getOrder(orderId: string): Promise<CustomerOrder | null>;
  getOrderTimeline(orderId: string): Promise<OrderTimelineEvent[]>;
  cancelOrder(input: CancelOrderInput): Promise<CustomerOrder>;
  reorder(orderId: string): Promise<ReorderResult>;
}

export const orderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ["ACCEPTED", "CANCELLED", "REJECTED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY_FOR_PICKUP"],
  READY_FOR_PICKUP: ["ASSIGNED"],
  ASSIGNED: ["ARRIVED_AT_RESTAURANT"],
  ARRIVED_AT_RESTAURANT: ["PICKED_UP"],
  PICKED_UP: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["ARRIVED_NEAR_CUSTOMER"],
  ARRIVED_NEAR_CUSTOMER: ["DELIVERED"],
  DELIVERED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function canTransitionOrder(from: OrderStatus, to: OrderStatus) {
  return orderTransitions[from].includes(to);
}

export function transitionOrder(order: CustomerOrder, to: OrderStatus): CustomerOrder {
  if (!canTransitionOrder(order.status, to)) {
    throw new Error(`Invalid mock order transition: ${order.status} to ${to}`);
  }
  return { ...order, status: to };
}

export function isTerminalOrderStatus(status: OrderStatus) {
  return status === "DELIVERED" || status === "CANCELLED" || status === "REJECTED";
}

export function canCancelOrder(status: OrderStatus, cancellationAvailableUntil?: string, now = Date.now()) {
  if (status !== "PLACED" && status !== "ACCEPTED" && status !== "PREPARING") return false;
  if (!cancellationAvailableUntil) return status !== "PREPARING";
  const deadline = Date.parse(cancellationAvailableUntil);
  return Number.isFinite(deadline) && now < deadline;
}

export function orderDetailHref(orderId: string) {
  return `/orders/${encodeURIComponent(orderId)}`;
}

export function orderTrackingHref(orderId: string) {
  return `${orderDetailHref(orderId)}/tracking`;
}

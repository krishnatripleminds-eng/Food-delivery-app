import { describe, expect, it } from "vitest";
import {
  cancelMockOrder,
  canonicalOrderFlow,
  getOrderById,
  mockOrderService,
  mockOrders,
  orderStatusDefinitions,
  reorderCartForOrder,
  timelineForOrder,
} from "@/services/mock-order-service";
import {
  canCancelOrder,
  canTransitionOrder,
  isTerminalOrderStatus,
  orderDetailHref,
  orderTrackingHref,
  orderTransitions,
  transitionOrder,
} from "@/services/order-service";
import type { CustomerOrder, OrderStatus } from "@/types/order";

function required<T>(value: T | undefined | null, label: string): T {
  if (!value) throw new Error(`Missing test fixture: ${label}`);
  return value;
}

const preparing = required(getOrderById(mockOrders, "DEMO-10482"), "preparing order");
const assigned = required(getOrderById(mockOrders, "DEMO-10483"), "assigned order");
const outForDelivery = required(getOrderById(mockOrders, "DEMO-10484"), "out-for-delivery order");
const arriving = required(getOrderById(mockOrders, "DEMO-10485"), "arriving order");
const delivered = required(getOrderById(mockOrders, "DEMO-10486"), "delivered order");
const cancelled = required(getOrderById(mockOrders, "DEMO-10487"), "cancelled order");
const placed: CustomerOrder = { ...preparing, id: "TEST-PLACED", status: "PLACED" };

const validTransitions = Object.entries(orderTransitions).flatMap(([from, targets]) =>
  targets.map((to) => [from, to] as const),
) as readonly (readonly [OrderStatus, OrderStatus])[];

describe("order history and lookup", () => {
  it("provides six deterministic order scenarios", () => {
    expect(mockOrders).toHaveLength(6);
    expect(mockOrders.map((order) => order.status)).toEqual([
      "PREPARING",
      "ASSIGNED",
      "OUT_FOR_DELIVERY",
      "ARRIVED_NEAR_CUSTOMER",
      "DELIVERED",
      "CANCELLED",
    ]);
  });

  it("separates active and past order history", () => {
    const active = mockOrders.filter((order) => !isTerminalOrderStatus(order.status));
    const past = mockOrders.filter((order) => isTerminalOrderStatus(order.status));
    expect(active).toHaveLength(4);
    expect(past).toHaveLength(2);
  });

  it("finds orders by ID case-insensitively", () => {
    expect(getOrderById(mockOrders, "demo-10484")?.merchant.name).toBe("Stone Oven Pizza Co.");
  });

  it("finds orders by public order number", () => {
    expect(getOrderById(mockOrders, delivered.orderNumber)?.id).toBe(delivered.id);
  });

  it("returns null for an unknown order", () => {
    expect(getOrderById(mockOrders, "UNKNOWN")).toBeNull();
  });

  it("keeps source fixtures isolated from service consumers", async () => {
    const orders = await mockOrderService.getOrders();
    required(orders[0], "cloned order").merchant.name = "Changed by consumer";
    expect(mockOrders[0]?.merchant.name).not.toBe("Changed by consumer");
  });

  it("supports both restaurant and hotel merchants", () => {
    expect(mockOrders.some((order) => order.merchant.businessType === "RESTAURANT")).toBe(true);
    expect(mockOrders.some((order) => order.merchant.businessType === "HOTEL")).toBe(true);
  });

  it("builds encoded detail and tracking routes", () => {
    expect(orderDetailHref("DEMO 10482")).toBe("/orders/DEMO%2010482");
    expect(orderTrackingHref("DEMO 10482")).toBe("/orders/DEMO%2010482/tracking");
  });
});

describe("order state machine", () => {
  it.each(validTransitions)("allows %s to transition to %s", (from, to) => {
    expect(canTransitionOrder(from, to)).toBe(true);
    expect(transitionOrder({ ...placed, status: from }, to).status).toBe(to);
  });

  it("rejects a skipped transition", () => {
    expect(canTransitionOrder("PLACED", "DELIVERED")).toBe(false);
    expect(() => transitionOrder(placed, "DELIVERED")).toThrow("Invalid mock order transition");
  });

  it.each(["DELIVERED", "CANCELLED", "REJECTED"] as const)("treats %s as terminal", (status) =>
    expect(isTerminalOrderStatus(status)).toBe(true),
  );

  it("keeps every terminal state transition-free", () => {
    expect(orderTransitions.DELIVERED).toEqual([]);
    expect(orderTransitions.CANCELLED).toEqual([]);
    expect(orderTransitions.REJECTED).toEqual([]);
  });

  it("exposes a definition for every status", () => {
    expect(Object.keys(orderStatusDefinitions)).toHaveLength(12);
    for (const status of Object.keys(orderTransitions) as OrderStatus[]) {
      expect(orderStatusDefinitions[status].status).toBe(status);
      expect(orderStatusDefinitions[status].headline).toBeTruthy();
    }
  });

  it("allows a short preparation cancellation grace window", () => {
    expect(canCancelOrder("PLACED")).toBe(true);
    expect(canCancelOrder("ACCEPTED")).toBe(true);
    expect(canCancelOrder("PREPARING", new Date(Date.now() + 60_000).toISOString())).toBe(true);
    expect(canCancelOrder("PREPARING", new Date(Date.now() - 1_000).toISOString())).toBe(false);
  });
});

describe("timeline and tracking boundaries", () => {
  it("marks exactly one canonical timeline event current", () => {
    const timeline = timelineForOrder(outForDelivery);
    expect(timeline.filter((event) => event.state === "CURRENT")).toHaveLength(1);
    expect(timeline.find((event) => event.state === "CURRENT")?.status).toBe("OUT_FOR_DELIVERY");
  });

  it("shows completed and upcoming events around the current state", () => {
    const timeline = timelineForOrder(preparing);
    expect(timeline[0]?.state).toBe("COMPLETE");
    expect(timeline.find((event) => event.status === "PREPARING")?.state).toBe("CURRENT");
    expect(timeline.at(-1)?.state).toBe("UPCOMING");
  });

  it("uses a short terminal timeline for cancelled orders", () => {
    const timeline = timelineForOrder(cancelled);
    expect(timeline.map((event) => event.status)).toEqual(["PLACED", "CANCELLED"]);
  });

  it.each([
    [preparing, "Preparing your order"],
    [assigned, "A delivery partner is assigned"],
    [outForDelivery, "Your order is on the way"],
    [arriving, "Arriving soon"],
    [delivered, "Delivered"],
    [cancelled, "Order cancelled"],
  ] as const)("maps %s to its customer-facing status headline", (order, headline) => {
    expect(orderStatusDefinitions[order.status].headline).toBe(headline);
  });

  it("marks only eligible lifecycle states as trackable", () => {
    expect(
      (Object.keys(orderStatusDefinitions) as OrderStatus[])
        .filter((status) => orderStatusDefinitions[status].trackable)
        .sort(),
    ).toEqual(
      [
        "ARRIVED_AT_RESTAURANT",
        "ARRIVED_NEAR_CUSTOMER",
        "ASSIGNED",
        "OUT_FOR_DELIVERY",
        "PICKED_UP",
        "PREPARING",
        "READY_FOR_PICKUP",
      ].sort(),
    );
  });

  it("contains no fixture coordinates or fabricated courier identity", () => {
    expect(JSON.stringify(orderStatusDefinitions)).not.toMatch(/latitude|longitude|Alex/);
  });

  it("preserves customer delivery instructions", () => {
    expect(outForDelivery.deliveryInstructions).toBe("Call when arriving");
  });

  it.each(["DELIVERED", "CANCELLED", "REJECTED"] as const)(
    "does not offer live tracking after %s",
    (status) => expect(orderStatusDefinitions[status].trackable).toBe(false),
  );

  it("does not claim live tracking before assignment", () => {
    expect(orderStatusDefinitions.PLACED.trackable).toBe(false);
    expect(orderStatusDefinitions.ACCEPTED.trackable).toBe(false);
  });
});

describe("cancellation and reorder boundaries", () => {
  it("cancels an eligible paid order and applies refund policy state", () => {
    const result = cancelMockOrder({ ...placed, paymentState: "PAID" }, "Ordered by mistake");
    expect(result.status).toBe("CANCELLED");
    expect(result.cancellation?.reason).toBe("Ordered by mistake");
    expect(result.paymentState).toBe("REFUND_POLICY_APPLIES");
  });

  it("keeps COD payment state when an eligible order is cancelled", () => {
    const result = cancelMockOrder(
      { ...placed, paymentMethod: "COD", paymentState: "PAYMENT_NOT_REQUIRED" },
      "Delivery time is too long",
    );
    expect(result.paymentState).toBe("PAYMENT_NOT_REQUIRED");
  });

  it("requires a cancellation reason", () => {
    expect(() => cancelMockOrder(placed, " ")).toThrow("Choose a cancellation reason");
  });

  it("rejects cancellation after the preparation grace period", () => {
    const expired = { ...preparing, cancellationAvailableUntil: new Date(Date.now() - 1_000).toISOString() };
    expect(() => cancelMockOrder(expired, "Changed my mind")).toThrow(
      "can no longer be cancelled",
    );
  });

  it("recreates a cart with merchant and item quantities intact", () => {
    const cart = reorderCartForOrder(delivered);
    expect(cart.merchantId).toBe(delivered.merchant.id);
    expect(cart.items).toEqual(delivered.items);
    expect(cart.items).not.toBe(delivered.items);
  });

  it("returns a ready cart through the service contract", async () => {
    const result = await mockOrderService.reorder(delivered.id);
    expect(result.status).toBe("READY");
    expect(result.cart.items).toHaveLength(delivered.items.length);
  });

  it("rejects cancellation for an unknown order", async () => {
    await expect(
      mockOrderService.cancelOrder({ orderId: "UNKNOWN", reason: "Ordered by mistake" }),
    ).rejects.toThrow("Order not found");
  });

  it("rejects reorder for an unknown order", async () => {
    await expect(mockOrderService.reorder("UNKNOWN")).rejects.toThrow("Order not found");
  });
});

describe("async order service contract", () => {
  it("returns an order and its timeline", async () => {
    await expect(mockOrderService.getOrder(outForDelivery.id)).resolves.toMatchObject({
      id: outForDelivery.id,
    });
    await expect(mockOrderService.getOrderTimeline(outForDelivery.id)).resolves.not.toHaveLength(0);
  });

  it("returns safe empty values for unknown order reads", async () => {
    await expect(mockOrderService.getOrder("UNKNOWN")).resolves.toBeNull();
    await expect(mockOrderService.getOrderTimeline("UNKNOWN")).resolves.toEqual([]);
  });

  it("keeps the canonical happy path in strict order", () => {
    expect(canonicalOrderFlow).toEqual([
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
    ]);
  });
});

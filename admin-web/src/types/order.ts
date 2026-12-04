import type { CartItem, CartState, CartTotals } from "@/types/cart";
import type { DeliveryAddress, PaymentMethod } from "@/types/checkout";
import type { BusinessType } from "@/types/discovery";

export type OrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "READY_FOR_PICKUP"
  | "ASSIGNED"
  | "ARRIVED_AT_RESTAURANT"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "ARRIVED_NEAR_CUSTOMER"
  | "DELIVERED"
  | "REJECTED"
  | "CANCELLED";

export type OrderHistoryFilter = "ALL" | "ACTIVE" | "DELIVERED" | "CANCELLED";
export type OrderPaymentState =
  | "PAID"
  | "PAYMENT_PENDING"
  | "PAYMENT_FAILED"
  | "PAYMENT_CANCELLED"
  | "PAYMENT_NOT_REQUIRED"
  | "REFUNDED"
  | "REFUND_POLICY_APPLIES";
export type TrackingFreshness = "LIVE" | "STALE" | "UNAVAILABLE";

export interface DeliveryLocation {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  heading?: number | null;
  speed?: number | null;
  recordedAt: string | null;
  freshness: TrackingFreshness;
}

export interface OrderStatusDefinition {
  status: OrderStatus;
  label: string;
  headline: string;
  message: string;
  terminal: boolean;
  trackable: boolean;
}

export interface OrderTimelineEvent {
  status: OrderStatus;
  label: string;
  description: string;
  timestamp?: string;
  state: "COMPLETE" | "CURRENT" | "UPCOMING" | "ALTERNATIVE";
}

export interface DeliveryPartner {
  id: string;
  name: string;
  initials: string;
  vehicleType: string;
  rating: number;
}

export interface DemoDeliveryAssignment {
  assignmentId: string;
  deliveryPartnerId: string;
  displayName: string;
  status: Extract<OrderStatus, "ASSIGNED" | "PICKED_UP" | "OUT_FOR_DELIVERY" | "DELIVERED">;
  assignedAt: string;
  location?: DeliveryLocation;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

export interface CustomerOrder {
  id: string;
  orderNumber: string;
  merchant: {
    id: string;
    name: string;
    businessType: BusinessType;
    image: string;
    imageAlt: string;
    area: string;
  };
  items: CartItem[];
  status: OrderStatus;
  placedAt: string;
  placedAtLabel: string;
  cancellationAvailableUntil?: string;
  updatedAtLabel: string;
  deliveredAtLabel?: string;
  estimatedDeliveryTime: string;
  deliveryAddress: DeliveryAddress;
  deliveryInstructions: string;
  paymentMethod: PaymentMethod;
  paymentState: OrderPaymentState;
  totals: CartTotals;
  /** Local-only assignment data used by the end-to-end demo workflow. */
  demoDelivery?: DemoDeliveryAssignment;
  cancellation?: {
    reason: string;
    cancelledAtLabel: string;
  };
}

export interface CancelOrderInput {
  orderId: string;
  reason: string;
}

export interface ReorderResult {
  status: "READY";
  cart: CartState;
  message: string;
}

import { apiConfig } from "@/config/api-config";
import { getFirebaseAuth } from "@/config/firebase-client";

export type DeliveryAssignmentStatus =
  | "AVAILABLE"
  | "ASSIGNED"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED";

export interface DeliveryAssignment {
  id: string;
  orderNumber: string;
  status: DeliveryAssignmentStatus;
  orderStatus: string;
  restaurant: {
    name: string;
    area: string;
    pickupAddressLine1?: string;
    locality?: string | null;
    city?: string | null;
    phone?: string | null;
  };
  dropoff: {
    locality?: string | null;
    city: string;
    recipientName?: string;
    phone?: string;
    addressLine1?: string;
    addressLine2?: string | null;
    state?: string;
    postalCode?: string;
    instructions?: string | null;
  };
  items: Array<{ name: string; quantity: number }>;
  /** Customer amount for the completed order, in minor currency units. */
  paidAmountMinor?: number | null;
  estimatedDeliveryMinutes: { min: number; max: number } | null;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryLocationUpdate {
  requestId: string;
  latitude: number;
  longitude: number;
  accuracy: number;
  heading: number | null;
  speed: number | null;
  recordedAt: string;
}

export interface DeliveryLocationDto {
  latitude?: number;
  longitude?: number;
  accuracy?: number;
  heading?: number | null;
  speed?: number | null;
  recordedAt: string | null;
  freshness: "LIVE" | "STALE" | "UNAVAILABLE";
}

export interface DeliveryPartnerProfile {
  id: string;
  email: string | null;
  displayName: string | null;
  role: "DELIVERY_PARTNER";
  status: "ACTIVE" | "SUSPENDED" | "DISABLED" | "PENDING";
}
export interface DeliveryCustomerProfile { id: string; displayName: string; status: string; memberSince: string; reviewCount: number; averageRating: number | null; reviews: Array<{ rating: number; comment: string | null; authorRole: string; createdAt: string }> }

export interface DeliveryNotification {
  id: string;
  type: "DELIVERY_ASSIGNED" | "DELIVERY_PICKED_UP" | "ORDER_CANCELLED";
  orderNumber: string;
  restaurantName: string;
  createdAt: string;
}
export interface CustomerPartyReview { id: string; orderId: string; rating: number; comment: string | null; authorRole: "MERCHANT" | "DELIVERY_PARTNER"; createdAt: string; }

export class DeliveryApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const user = getFirebaseAuth().currentUser;
  if (!user) throw new DeliveryApiError("Delivery Partner sign-in is required.", 401);
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${await user.getIdToken()}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  const payload = (await response.json().catch(() => ({}))) as { message?: string };
  if (!response.ok) {
    throw new DeliveryApiError(payload.message ?? "Delivery request failed.", response.status);
  }
  return payload as T;
}

function actionKey(assignmentId: string, action: string) {
  const storageKey = `delivery-action:${assignmentId}:${action}`;
  const existing = globalThis.sessionStorage.getItem(storageKey);
  if (existing) return { storageKey, value: existing };
  const value = globalThis.crypto.randomUUID();
  globalThis.sessionStorage.setItem(storageKey, value);
  return { storageKey, value };
}

export const deliveryApiService = {
  profile: () => request<DeliveryPartnerProfile>("/delivery/profile"),
  requests: () => request<DeliveryAssignment[]>("/delivery/requests"),
  active: () => request<DeliveryAssignment | null>("/delivery/assignments/active"),
  history: () => request<DeliveryAssignment[]>("/delivery/assignments/history"),
  notifications: () => request<DeliveryNotification[]>("/delivery/notifications"),
  location: (assignmentId: string) => request<DeliveryLocationDto>(`/delivery/assignments/${encodeURIComponent(assignmentId)}/location`),
  detail: (assignmentId: string) =>
    request<DeliveryAssignment>(`/delivery/assignments/${encodeURIComponent(assignmentId)}`),
  customerReview: (assignmentId: string) => request<CustomerPartyReview | null>(`/delivery/assignments/${encodeURIComponent(assignmentId)}/customer-review`),
  customerProfile: (assignmentId: string) => request<DeliveryCustomerProfile>(`/delivery/assignments/${encodeURIComponent(assignmentId)}/customer-profile`),
  submitCustomerReview: (assignmentId: string, body: { rating: number; comment?: string | null }) => request<CustomerPartyReview>(`/delivery/assignments/${encodeURIComponent(assignmentId)}/customer-review`, { method: "POST", body: JSON.stringify(body) }),
  updateLocation: (assignmentId: string, location: DeliveryLocationUpdate) =>
    request(`/delivery/assignments/${encodeURIComponent(assignmentId)}/location`, {
      method: "POST",
      body: JSON.stringify(location),
    }),
  action: async (
    assignmentId: string,
    action: "accept" | "reject" | "confirm-pickup" | "start-delivery" | "complete",
  ) => {
    const key = actionKey(assignmentId, action);
    const result = await request<DeliveryAssignment | null>(
      `/delivery/assignments/${encodeURIComponent(assignmentId)}/${action}`,
      { method: "POST", body: JSON.stringify({ idempotencyKey: key.value }) },
    );
    globalThis.sessionStorage.removeItem(key.storageKey);
    return result;
  },
};

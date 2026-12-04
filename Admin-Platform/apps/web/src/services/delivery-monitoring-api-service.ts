import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";

export type DeliveryFreshness = "LIVE" | "STALE" | "UNAVAILABLE";

export interface NearbyDeliveryPartner {
  deliveryPartnerId: string;
  displayName: string | null;
  vehicleNumber: string | null;
  distanceKm: number | null;
  latitude: number | null;
  longitude: number | null;
  recordedAt: string | null;
  freshness: DeliveryFreshness;
  eligible: boolean;
  activeAssignment: { id: string; orderNumber: string; status: string } | null;
}

export interface MerchantDeliveryTracking {
  orderNumber: string;
  orderStatus: string;
  assignment: {
    id: string;
    status: string;
    deliveryPartnerId: string | null;
    displayName: string | null;
  } | null;
  location: {
    latitude?: number;
    longitude?: number;
    accuracy?: number;
    heading?: number | null;
    speed?: number | null;
    recordedAt: string | null;
    freshness: DeliveryFreshness;
  };
}

export interface AdminDeliveryPartner {
  deliveryPartnerId: string;
  displayName: string | null;
  accountStatus: string;
  approvalStatus: string;
  isOnline: boolean;
  eligible: boolean;
  location: MerchantDeliveryTracking["location"];
  activeAssignment: { id: string; orderNumber: string; status: string } | null;
}

export interface AdminDeliveryPartnersPage {
  page: number;
  pageSize: number;
  total: number;
  records: AdminDeliveryPartner[];
}

export interface AdminDeliveryFinance {
  date: string;
  currency: "INR";
  sourceNotes: string[];
  summary: {
    partners: number;
    completedRides: number;
    paidMinor: number;
    codDeliveredMinor: number;
    cashReceivedMinor: number | null;
    earningsMinor: number | null;
  };
  partnersFinance: Array<{
    deliveryPartnerId: string;
    displayName: string | null;
    accountStatus: string;
    completedRides: number;
    paidMinor: number;
    codDeliveredMinor: number;
    cashReceivedMinor: number | null;
    earningsMinor: number | null;
  }>;
}

async function request<T>(path: string): Promise<T> {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in to access delivery monitoring.");
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = (await response.json().catch(() => null)) as { message?: string } | T | null;
  if (!response.ok) {
    throw new Error(
      payload && typeof payload === "object" && "message" in payload && payload.message
        ? payload.message
        : "Delivery monitoring could not be loaded.",
    );
  }
  return payload as T;
}

export const deliveryMonitoringApiService = {
  nearby: (restaurantId: string, limit = 25, orderReference?: string) =>
    request<NearbyDeliveryPartner[]>(
      `/partner/restaurants/${encodeURIComponent(restaurantId)}/delivery-partners?limit=${limit}${orderReference ? `&orderReference=${encodeURIComponent(orderReference)}` : ""}`,
    ),
  tracking: (orderId: string) =>
    request<MerchantDeliveryTracking>(
      `/partner/orders/${encodeURIComponent(orderId)}/delivery-tracking`,
    ),
  adminPartners: (page = 1, pageSize = 25) =>
    request<AdminDeliveryPartnersPage>(
      `/admin/delivery/partners?page=${page}&pageSize=${pageSize}`,
    ),
  adminFinance: (date?: string) =>
    request<AdminDeliveryFinance>(
      `/admin/delivery/finance${date ? `?date=${encodeURIComponent(date)}` : ""}`,
    ),
};

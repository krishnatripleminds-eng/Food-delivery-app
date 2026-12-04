import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";

export interface AdminOrderRow {
  id: string;
  orderNumber: string;
  status: string;
  paymentState: string;
  paymentMethod: string;
  currency: string;
  totalMinor: number;
  createdAt: string;
  updatedAt: string;
  restaurantName: string;
  customerName: string | null;
  assignmentStatus: string | null;
  deliveryPartnerId: string | null;
  courierName: string | null;
}

export interface AdminOrdersPage {
  page: number;
  pageSize: number;
  total: number;
  records: AdminOrderRow[];
}

export interface AdminOrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  placedAt: string;
  merchant: { name: string };
  items: Array<{ id: string; name: string; quantity: number; lineTotalMinor: number }>;
  totals: { finalTotalMinor: number };
  timeline: Array<{ eventType: string; fromStatus: string | null; status: string | null; timestamp: string }>;
  deliveryAssignment: { id: string; status: string; deliveryPartnerId: string | null } | null;
  estimatedDeliveryTime?: string;
}

export interface DispatchPartner {
  deliveryPartnerId: string;
  displayName: string | null;
  eligible: boolean;
  isOnline: boolean;
  approvalStatus: string;
  location: { freshness: "LIVE" | "STALE" | "UNAVAILABLE" };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...init?.headers },
  });
  const payload = (await response.json().catch(() => null)) as { message?: string } | T | null;
  if (!response.ok) {
    throw new Error(payload && typeof payload === "object" && "message" in payload && payload.message
      ? payload.message : "The admin order request failed.");
  }
  return payload as T;
}

export const adminOrderApiService = {
  list: (filters: { page?: number; status?: string; search?: string } = {}) => {
    const params = new URLSearchParams({ page: String(filters.page ?? 1), pageSize: "25" });
    if (filters.status) params.set("status", filters.status);
    if (filters.search) params.set("search", filters.search);
    return request<AdminOrdersPage>(`/admin/orders?${params}`);
  },
  detail: (orderId: string) => request<AdminOrderDetail>(`/admin/orders/${encodeURIComponent(orderId)}`),
  reassign: (orderId: string, deliveryPartnerId: string, reason: string) => request<AdminOrderDetail>(
    `/admin/orders/${encodeURIComponent(orderId)}/reassign`,
    { method: "POST", body: JSON.stringify({ deliveryPartnerId, reason }) },
  ),
  overrideEta: (orderId: string, minMinutes: number, maxMinutes: number, reason: string) => request<AdminOrderDetail>(
    `/admin/orders/${encodeURIComponent(orderId)}/eta`,
    { method: "POST", body: JSON.stringify({ minMinutes, maxMinutes, reason }) },
  ),
  dispatchPartners: () => request<{ records: DispatchPartner[] }>("/admin/delivery/partners?page=1&pageSize=100"),
};

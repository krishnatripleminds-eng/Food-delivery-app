import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";

export interface AdminCustomerAccount {
  id: string;
  displayName: string | null;
  email: string | null;
  status: "ACTIVE" | "SUSPENDED" | "DISABLED" | "PENDING";
  createdAt: string;
  updatedAt: string;
  orderCount: number;
  hasActiveOrder: boolean;
}
export interface AdminCustomerPage { page: number; pageSize: number; total: number; records: AdminCustomerAccount[] }
export interface AdminCustomerDetail {
  customer: {
    id: string;
    displayName: string | null;
    email: string | null;
    phone: string | null;
    status: "ACTIVE" | "SUSPENDED" | "DISABLED" | "PENDING";
    createdAt: string;
    updatedAt: string;
    foodPreference: string | null;
    foodInterests: string[];
    preferencesCompleted: boolean;
  };
  summary: { orderCount: number; deliveredCount: number; lifetimeSpendMinor: number };
  orders: Array<{
    id: string; orderNumber: string; status: string; currency: string; subtotalMinor: number;
    discountMinor: number; deliveryFeeMinor: number; taxMinor: number; totalMinor: number;
    paymentMethod: string; paymentState: string; createdAt: string; updatedAt: string;
    restaurantName: string; restaurantArea: string | null; deliveryStatus: string | null;
    deliveryPartnerName: string | null;
    items: Array<{ name: string; quantity: number; unitPriceMinor: number; lineTotalMinor: number; customizations: Array<{ group: string; option: string }> }>;
    timeline: Array<{ status: string; at: string }>;
  }>;
  savedAddresses: Array<{ id: string; label: string; recipientName: string; locality: string | null; city: string; state: string; postalCode: string; isDefault: boolean; createdAt: string }>;
  supportTickets: Array<{ reference: string; category: string; description: string; status: string; createdAt: string; orderNumber: string | null }>;
  reviews: Array<{ restaurantRating: number; deliveryRating: number | null; comment: string | null; createdAt: string; orderNumber: string; restaurantName: string }>;
}
export interface AdminAuditEvent {
  id: string;
  eventType: string;
  entityType: string;
  entityId: string;
  changes: unknown;
  createdAt: string;
  actorName: string | null;
  actorEmail: string | null;
}
export interface AdminAuditPage { page: number; pageSize: number; total: number; records: AdminAuditEvent[] }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...init?.headers },
  });
  const payload = (await response.json().catch(() => null)) as { message?: string } | T | null;
  if (!response.ok) throw new Error(payload && typeof payload === "object" && "message" in payload && payload.message ? payload.message : "Admin governance request failed.");
  return payload as T;
}

export const adminGovernanceApiService = {
  customers: (filters: { page?: number; pageSize?: number; status?: string; search?: string } = {}) => {
    const params = new URLSearchParams({ page: String(filters.page ?? 1), pageSize: String(filters.pageSize ?? 25) });
    if (filters.status) params.set("status", filters.status);
    if (filters.search) params.set("search", filters.search);
    return request<AdminCustomerPage>(`/admin/platform/customers?${params}`);
  },
  customerDetail: (userId: string) => request<AdminCustomerDetail>(`/admin/platform/customers/${encodeURIComponent(userId)}`),
  setCustomerStatus: (userId: string, status: "ACTIVE" | "SUSPENDED", reason: string) => request<{ id: string; status: string }>(
    `/admin/platform/customers/${encodeURIComponent(userId)}/status`,
    { method: "PATCH", body: JSON.stringify({ status, reason }) },
  ),
  audit: (filters: { page?: number; eventType?: string; entityType?: string } = {}) => {
    const params = new URLSearchParams({ page: String(filters.page ?? 1), pageSize: "50" });
    if (filters.eventType) params.set("eventType", filters.eventType);
    if (filters.entityType) params.set("entityType", filters.entityType);
    return request<AdminAuditPage>(`/admin/platform/audit-events?${params}`);
  },
};

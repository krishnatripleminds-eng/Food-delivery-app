import { API_BASE_URL, authenticatedJson } from './restaurant-api';

export type PartnerRestaurant = { id: string; displayName: string; slug: string; approvalStatus: string; publicationStatus: string; operationalStatus: string; cuisines: string[]; deliveryEta: { min: number; max: number } | null };
export type PartnerOrder = { id: string; orderNumber: string; status: string; merchant: { name: string }; totals?: { finalTotalMinor: number }; createdAt?: string };
export type PartnerAccount = { id: string; displayName: string | null; restaurants: PartnerRestaurant[] };
export type DeliveryAssignment = { id: string; orderNumber: string; status: string; orderStatus: string; restaurant: { name: string; area: string }; dropoff: { recipientName?: string; addressLine1?: string; city: string }; items: Array<{ name: string; quantity: number }>; estimatedDeliveryMinutes: { min: number; max: number } | null };
export type AdminOverview = { orders: { total: number; completed: number; cancelled: number }; financials: { grossOrderValueMinor: number; codOrderValueMinor: number }; delivery: { active: number }; recentOrders: Array<{ orderNumber: string; restaurantName: string; totalMinor: number; status: string }> };

export async function roleRequest<T>(path: string, token: string, init?: RequestInit) {
  return authenticatedJson<T>(path, token, init);
}

export const roleApi = {
  partnerMe: (token: string) => roleRequest<PartnerAccount>('/partner/me', token),
  partnerOrders: (token: string) => roleRequest<PartnerOrder[]>('/partner/orders', token),
  partnerTransition: (token: string, orderId: string, action: 'accept' | 'reject' | 'start-preparing' | 'mark-ready') => roleRequest<PartnerOrder>(`/partner/orders/${encodeURIComponent(orderId)}/${action}`, token, { method: 'POST' }),
  deliveryProfile: (token: string) => roleRequest<{ displayName: string | null; status: string }>('/delivery/profile', token),
  deliveryRequests: (token: string) => roleRequest<DeliveryAssignment[]>('/delivery/requests', token),
  deliveryActive: (token: string) => roleRequest<DeliveryAssignment | null>('/delivery/assignments/active', token),
  deliveryAction: (token: string, assignmentId: string, action: 'accept' | 'reject' | 'confirm-pickup' | 'start-delivery' | 'complete') => roleRequest<DeliveryAssignment | null>(`/delivery/assignments/${encodeURIComponent(assignmentId)}/${action}`, token, { method: 'POST', body: JSON.stringify({ idempotencyKey: `${Date.now()}-${assignmentId}` }) }),
  adminOverview: (token: string) => roleRequest<AdminOverview>('/admin/restaurants/overview', token),
};

export function money(minor = 0) { return `₹${Math.round(minor / 100).toLocaleString('en-IN')}`; }

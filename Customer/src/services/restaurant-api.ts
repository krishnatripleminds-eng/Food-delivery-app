export type PublicRestaurant = {
  id: string;
  slug: string;
  displayName: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  businessType: 'RESTAURANT' | 'HOTEL';
  cuisines: string[];
  addressSummary: string | null;
  locality: string | null;
  city: string | null;
  operationalStatus: 'OPEN' | 'CLOSED' | 'PAUSED' | 'TEMPORARILY_UNAVAILABLE';
  minimumOrderMinor: number;
  deliveryEta: { min: number; max: number } | null;
  deliveryFeeMinor: number;
};

export type MenuCustomizationGroup = { id: string; name: string; selectionType: 'SINGLE' | 'MULTIPLE'; required: boolean; minimumSelections: number; maximumSelections: number; options: Array<{ id: string; name: string; priceDeltaMinor: number; available: true }> };
export type PublicMenuItem = { id: string; name: string; description: string | null; imageUrl: string | null; priceMinor: number; currency: string; dietaryType: string; servingUnit?: 'PLATE' | 'BOWL' | 'GLASS' | 'CUP' | 'PIECE' | 'BOX' | 'PACK' | 'KG' | 'LITRE'; available: boolean; displayOrder: number; customizationOptions?: MenuCustomizationGroup[] };
export type PublicMenu = { categories: Array<{ id: string; name: string; description: string | null; displayOrder: number; items: PublicMenuItem[] }> };

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://mealora-customer-api.onrender.com/api/v1';

async function getJson<T>(path: string): Promise<T> {
  const controller = new AbortController();
  // Neon's compute can take a few seconds to wake after being idle. A 3.5s
  // timeout pushed the Customer app into preview mode even though the API was
  // healthy and completed the request shortly afterwards.
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`Mealora API returned ${response.status}`);
    return (await response.json()) as T;
  } finally {
    clearTimeout(timeout);
  }
}

export function listRestaurants() { return getJson<PublicRestaurant[]>('/public/restaurants'); }
export function getRestaurant(slug: string) { return getJson<PublicRestaurant>(`/public/restaurants/${encodeURIComponent(slug)}`); }
export function getRestaurantMenu(slug: string) { return getJson<PublicMenu>(`/public/restaurants/${encodeURIComponent(slug)}/menu`); }

export type DeliveryAddress = { id: string; label: string; recipientName: string; phone: string; addressLine1: string; addressLine2?: string | null; landmark?: string | null; locality?: string | null; city: string; state: string; postalCode: string; countryCode: string; isDefault: boolean };
export async function authenticatedJson<T>(path: string, token: string, init?: RequestInit) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, { ...init, signal: controller.signal, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init?.headers } });
    if (!response.ok) { const payload = await response.json().catch(() => null) as { message?: string } | null; throw new Error(payload?.message ?? `Mealora API returned ${response.status}`); }
    return await response.json() as T;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw new Error('Mealora server is offline. Your changes can still be saved on this device.');
    throw error;
  } finally { clearTimeout(timeout); }
}
export function listAddresses(token: string) { return authenticatedJson<DeliveryAddress[]>('/addresses', token); }
export function createAddress(token: string, address: Omit<DeliveryAddress, 'id' | 'isDefault'> & { isDefault?: boolean }) { return authenticatedJson<DeliveryAddress>('/addresses', token, { method: 'POST', body: JSON.stringify({ ...address, source: 'MANUAL', isDefault: address.isDefault ?? true, countryCode: address.countryCode || 'IN' }) }); }
export function updateAddress(token: string, addressId: string, address: Partial<Omit<DeliveryAddress, 'id' | 'isDefault'>>) { return authenticatedJson<DeliveryAddress>(`/addresses/${encodeURIComponent(addressId)}`, token, { method: 'PATCH', body: JSON.stringify(address) }); }
export function deleteAddress(token: string, addressId: string) { return authenticatedJson<{ deleted: boolean }>(`/addresses/${encodeURIComponent(addressId)}`, token, { method: 'DELETE' }); }
export function setDefaultAddress(token: string, addressId: string) { return authenticatedJson<DeliveryAddress>(`/addresses/${encodeURIComponent(addressId)}/default`, token, { method: 'POST' }); }
export type CustomerOrderItem = { id: string; menuItemId: string; name: string; quantity: number; lineTotalMinor: number };
export type CustomerOrder = {
  id: string; orderNumber: string; status: string;
  merchant: { id?: string; name: string; area?: string; pickupAddress?: { addressLine1: string | null; locality: string | null; city: string | null; latitude: number | null; longitude: number | null } };
  items?: CustomerOrderItem[]; totals: { finalTotalMinor: number }; createdAt?: string; placedAt?: string; placedAtLabel?: string; updatedAtLabel?: string;
  timeline?: Array<{ eventType: string; fromStatus: string | null; status: string; timestamp: string }>;
  deliveryAddress?: { recipientName: string; addressLine1: string; addressLine2?: string; city: string; state: string; postalCode: string; latitude?: number; longitude?: number };
  estimatedDeliveryTime?: string | null; cancellationAvailableUntil?: string | null; cancellation?: { reason: string; cancelledAtLabel: string }
};
export function listOrders(token: string) { return authenticatedJson<CustomerOrder[]>('/orders', token); }
export function getOrder(token: string, orderId: string) { return authenticatedJson<CustomerOrder & { merchant: CustomerOrder['merchant'] & { id: string }; items: CustomerOrderItem[]; deliveryAddress: NonNullable<CustomerOrder['deliveryAddress']>; paymentMethod: string }>('/orders/'+encodeURIComponent(orderId), token); }
export function cancelOrder(token: string, orderId: string, reason: string) { return authenticatedJson<CustomerOrder>(`/orders/${encodeURIComponent(orderId)}/cancel`, token, { method: 'POST', body: JSON.stringify({ reason }) }); }
export function getDeliveryLocation(token: string, orderId: string) { return authenticatedJson<{ latitude?: number; longitude?: number; recordedAt?: string | null; freshness?: 'LIVE' | 'STALE' | 'UNAVAILABLE'; assignmentStatus?: string } | null>('/orders/'+encodeURIComponent(orderId)+'/delivery-location', token); }
export type CustomerReview = { id: string; rating: number; comment: string | null; createdAt?: string };
export function getOrderReview(token: string, orderId: string) { return authenticatedJson<CustomerReview | null>(`/orders/${encodeURIComponent(orderId)}/review`, token); }
export function submitOrderReview(token: string, orderId: string, rating: number, comment?: string) { return authenticatedJson<CustomerReview>(`/orders/${encodeURIComponent(orderId)}/review`, token, { method: 'POST', body: JSON.stringify({ rating, comment: comment?.trim() || null }) }); }
export type SupportTicket = { id: string; reference: string; category: string; description: string; status: string; orderId?: string | null; createdAt: string; updatedAt: string };
export function listSupportTickets(token: string) { return authenticatedJson<SupportTicket[]>('/support/tickets', token); }
export function createSupportTicket(token: string, input: { category: string; description: string; orderId?: string }) { return authenticatedJson<SupportTicket>('/support/tickets', token, { method: 'POST', body: JSON.stringify(input) }); }
export function getProfile(token: string) { return authenticatedJson<{ id: string; displayName: string | null; email: string | null; phone: string | null; role: string; status: string }>('/users/me', token); }
export function updateProfile(token: string, displayName: string) { return authenticatedJson<{ displayName: string | null }>('/users/me', token, { method: 'PATCH', body: JSON.stringify({ displayName }) }); }

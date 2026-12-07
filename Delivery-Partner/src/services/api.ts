import * as Crypto from 'expo-crypto';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:4000/api/v1';

export type DeliveryAssignment = {
  id: string;
  orderNumber: string;
  status: 'AVAILABLE' | 'ASSIGNED' | 'PICKED_UP' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
  orderStatus: string;
  restaurant: { name: string; area: string; pickupAddressLine1?: string; locality?: string; city?: string; latitude?: number | null; longitude?: number | null; phone?: string };
  dropoff: { recipientName?: string; phone?: string; addressLine1?: string; addressLine2?: string; city: string; state?: string; postalCode?: string; instructions?: string; latitude?: number | null; longitude?: number | null };
  items: Array<{ name: string; quantity: number }>;
  paidAmountMinor?: number | null;
  estimatedDeliveryMinutes: { min: number; max: number } | null;
  createdAt: string;
  orderPlacedAt?: string;
  updatedAt: string;
  acceptedAt?: string | null;
  pickedUpAt?: string | null;
  outForDeliveryAt?: string | null;
  deliveredAt?: string | null;
};

export type DeliveryProfile = { id: string; email: string | null; displayName: string | null; role: string; status: string; approvalStatus: string; isOnline: boolean; lastSeenAt: string | null; phone?: string; city?: string; vehicleType?: string; vehicleNumber?: string };
export type DeliveryLocation = { latitude: number; longitude: number; accuracy: number; heading: number | null; speed: number | null; recordedAt: string; freshness?: string };
export type DeliveryNotice = { id: string; type: 'DELIVERY_ASSIGNED' | 'DELIVERY_PICKED_UP' | 'ORDER_CANCELLED'; orderNumber: string; restaurantName: string; createdAt: string };
export type DeliveryReview = { id: string; orderNumber: string; restaurantName: string; deliveryRating?: number; comment: string; createdAt: string };

async function request<T>(path: string, token: string, init?: RequestInit, timeoutMs = 20_000): Promise<T> {
  const requestUrl = `${API_BASE_URL}${path}`;
  const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init?.headers };
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(requestUrl, { ...init, signal: controller.signal, headers });
      const payload = await response.json().catch(() => null);
      if (!response.ok) throw new Error(payload?.message ?? `Mealora API returned ${response.status}`);
      return payload as T;
    } catch (error) {
      lastError = error;
      const retryable = error instanceof Error && (error.name === 'AbortError' || /fetch failed|network request failed|network error|request has been cancel|cancelled/i.test(error.message));
      if (!retryable || attempt === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 750 * (attempt + 1)));
    } finally { clearTimeout(timeout); }
  }

  if (lastError instanceof Error && lastError.name === 'AbortError') {
    throw new Error(`Mealora’s API is taking too long to respond at ${API_BASE_URL}. Please try again in a moment.`);
  }
  if (lastError instanceof Error && /fetch failed|network request failed|network error|request has been cancel|cancelled/i.test(lastError.message)) {
    throw new Error(`Could not reach Mealora’s API at ${API_BASE_URL}. Check your internet connection and try again.`);
  }
  throw lastError;
}

export const deliveryApi = {
  register: (token: string) => request<{ registered: boolean }>('/auth/delivery/register', token, { method: 'POST', body: JSON.stringify({}) }),
  onboarding: (token: string) => request<{ user: { id: string; displayName: string | null }; application: (Record<string, unknown> & { approvalStatus: string; rejectionReason?: string | null }) | null }>('/delivery/onboarding/me', token),
  submitOnboarding: (token: string, input: { fullName: string; phone: string; city: string; vehicleType: string; vehicleNumber: string; licenceNumber: string; emergencyContact: string; bankAccountName: string; bankAccountNumber: string; bankIfsc: string; bankName: string; driverPhotoData: string; panCardPhotoData: string; vehicleNumberPhotoData: string }) => request<Record<string, unknown>>('/delivery/onboarding/submit', token, { method: 'POST', body: JSON.stringify(input) }),
  profile: (token: string) => request<DeliveryProfile>('/delivery/profile', token),
  availability: (token: string, isOnline: boolean) => request<{ isOnline: boolean; lastSeenAt: string | null }>('/delivery/availability', token, { method: 'PATCH', body: JSON.stringify({ isOnline }) }),
  presenceLocation: (token: string, value: Omit<DeliveryLocation, 'freshness'>) => request<DeliveryLocation>('/delivery/availability/location', token, { method: 'POST', body: JSON.stringify({ ...value, requestId: Crypto.randomUUID() }) }),
  requests: (token: string) => request<DeliveryAssignment[]>('/delivery/requests', token),
  active: (token: string) => request<DeliveryAssignment | null>('/delivery/assignments/active', token),
  history: (token: string) => request<DeliveryAssignment[]>('/delivery/assignments/history', token),
  notifications: (token: string) => request<DeliveryNotice[]>('/delivery/notifications', token),
  reviews: (token: string) => request<DeliveryReview[]>('/delivery/reviews', token),
  detail: (token: string, id: string) => request<DeliveryAssignment>(`/delivery/assignments/${encodeURIComponent(id)}`, token),
  action: (token: string, id: string, action: 'accept' | 'reject' | 'confirm-pickup' | 'start-delivery' | 'complete') => request<DeliveryAssignment | null>(`/delivery/assignments/${encodeURIComponent(id)}/${action}`, token, { method: 'POST', body: JSON.stringify({ idempotencyKey: `${Crypto.randomUUID()}-${action}` }) }),
  location: (token: string, id: string, value: Omit<DeliveryLocation, 'freshness'>) => request<DeliveryLocation>(`/delivery/assignments/${encodeURIComponent(id)}/location`, token, { method: 'POST', body: JSON.stringify({ ...value, requestId: Crypto.randomUUID() }) }),
};

export function money(minor = 0) { return `₹${Math.round(minor / 100).toLocaleString('en-IN')}`; }

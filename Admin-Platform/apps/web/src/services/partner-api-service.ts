import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";
import type { CustomerOrder } from "@/types/order";

export type PartnerSection =
  | "dashboard"
  | "onboarding"
  | "delivery"
  | "profile"
  | "locations"
  | "service-zones"
  | "menu"
  | "catalog"
  | "categories"
  | "items"
  | "orders"
  | "delivered-orders"
  | "order-detail"
  | "reviews"
  | "offers"
  | "staff"
  | "sales"
  | "earnings"
  | "documents"
  | "compliance"
  | "settings";

export interface PartnerRestaurant {
  id: string;
  businessType: "RESTAURANT" | "HOTEL";
  displayName: string;
  description: string | null;
  slug: string;
  logoUrl: string | null;
  coverImageUrl: string | null;
  cuisines: string[];
  publicPhone: string | null;
  businessHours: unknown;
  minimumOrderMinor: number;
  deliveryEta: { min: number; max: number } | null;
  deliveryRadiusKm: number;
  deliveryFeeMinor: number;
  approvalStatus: "DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED";
  publicationStatus:
    | "UNPUBLISHED"
    | "PUBLISHED"
    | "UNPUBLISHED_BY_PARTNER"
    | "UNPUBLISHED_BY_PLATFORM";
  operationalStatus: "OPEN" | "CLOSED" | "PAUSED" | "TEMPORARILY_UNAVAILABLE";
  createdAt: string;
  updatedAt: string;
}

export interface PartnerAccount {
  id: string;
  displayName: string | null;
  restaurants: PartnerRestaurant[];
}
export interface CustomerProfileSummary { id: string; displayName: string; status: string; memberSince: string; reviewCount: number; averageRating: number | null; reviews: Array<{ rating: number; comment: string | null; authorRole: string; createdAt: string }> }

export interface PartnerMenu {
  categories: Array<{
    id: string;
    name: string;
    description: string | null;
    displayOrder: number;
    publicationStatus: "DRAFT" | "PUBLISHED";
    items: Array<{
      id: string;
      name: string;
      description: string | null;
      imageUrl: string | null;
      priceMinor: number;
      currency: string;
      dietaryType: "VEG" | "NON_VEG" | "VEGAN" | "EGG" | "OTHER" | "ALCOHOLIC" | "NON_ALCOHOLIC";
      servingUnit?: "PLATE" | "BOWL" | "GLASS" | "CUP" | "PIECE" | "BOX" | "PACK" | "KG" | "LITRE";
      customizationOptions: unknown;
      availability: "AVAILABLE" | "UNAVAILABLE";
      publicationStatus: "DRAFT" | "PUBLISHED";
      displayOrder: number;
    }>;
  }>;
}
export interface PartnerCategoryOption { id: string; name: string; classification: string; description: string | null; displayOrder: number; }

export interface PartnerLocation {
  id: string;
  label: string | null;
  addressLine1: string;
  addressLine2: string | null;
  locality: string | null;
  city: string;
  region: string;
  postalCode: string;
  countryCode: string;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
  isPrimary: boolean;
}

export interface PartnerServiceZone {
  id: string;
  name: string;
  city: string;
  radiusKm: number;
  active: boolean;
  coordinate?: { latitude: number; longitude: number };
}

export type PartnerOrder = CustomerOrder;
export interface CustomerPartyReview { id: string; orderId: string; rating: number; comment: string | null; authorRole: "MERCHANT" | "DELIVERY_PARTNER"; createdAt: string; }

export class PartnerApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new PartnerApiError("Sign in to access the Restaurant Partner platform.", 401);
  const requestInit: RequestInit = {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  };
  let response: Response;
  try {
    response = await fetch(`${apiConfig.baseUrl}${path}`, requestInit);
  } catch {
    throw new PartnerApiError(
      "The partner service is unavailable. Check that the API is running and try again.",
      503,
    );
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new PartnerApiError(
      payload?.message ?? "The partner service could not complete this request.",
      response.status,
    );
  }
  return (await response.json()) as T;
}

export const partnerApiService = {
  categories: () => request<PartnerCategoryOption[]>("/partner/categories"),
  me: () => request<PartnerAccount>("/partner/me"),
  createRestaurant: (input: Record<string, unknown>) =>
    request<PartnerRestaurant>("/partner/restaurants", {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateRestaurant: (restaurantId: string, input: Record<string, unknown>) =>
    request<PartnerRestaurant>(`/partner/restaurants/${restaurantId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  submitRestaurant: (restaurantId: string) =>
    request<PartnerRestaurant>(`/partner/restaurants/${restaurantId}/submit`, {
      method: "POST",
    }),
  menu: (restaurantId: string) => request<PartnerMenu>(`/partner/restaurants/${restaurantId}/menu`),
  locations: (restaurantId: string) =>
    request<PartnerLocation[]>(`/partner/restaurants/${restaurantId}/locations`),
  serviceZones: () => request<PartnerServiceZone[]>("/public/platform/service-zones"),
  createLocation: (restaurantId: string, input: Record<string, unknown>) =>
    request<PartnerLocation>(`/partner/restaurants/${restaurantId}/locations`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  createCategory: (restaurantId: string, input: Record<string, unknown>) =>
    request<PartnerMenu["categories"][number]>(`/partner/restaurants/${restaurantId}/menu/categories`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateCategory: (categoryId: string, input: Record<string, unknown>) =>
    request(`/partner/menu/categories/${categoryId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  createItem: (restaurantId: string, input: Record<string, unknown>) =>
    request(`/partner/restaurants/${restaurantId}/menu/items`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  updateItem: (itemId: string, input: Record<string, unknown>) =>
    request(`/partner/menu/items/${itemId}`, {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  orders: () => request<PartnerOrder[]>("/partner/orders"),
  customerReview: (orderId: string) => request<CustomerPartyReview | null>(`/partner/orders/${encodeURIComponent(orderId)}/customer-review`),
  customerProfile: (orderId: string) => request<CustomerProfileSummary>(`/partner/orders/${encodeURIComponent(orderId)}/customer-profile`),
  submitCustomerReview: (orderId: string, body: { rating: number; comment?: string | null }) => request<CustomerPartyReview>(`/partner/orders/${encodeURIComponent(orderId)}/customer-review`, { method: "POST", body: JSON.stringify(body) }),
  order: (orderId: string) =>
    request<PartnerOrder>(`/partner/orders/${encodeURIComponent(orderId)}`),
  transitionOrder: (
    orderId: string,
    action: "accept" | "reject" | "start-preparing" | "mark-ready",
  ) =>
    request<PartnerOrder>(`/partner/orders/${encodeURIComponent(orderId)}/${action}`, {
      method: "POST",
    }),
  assignDelivery: (orderId: string, deliveryPartnerId: string) =>
    request<PartnerOrder>(`/partner/orders/${encodeURIComponent(orderId)}/assign-delivery`, {
      method: "POST",
      body: JSON.stringify({ deliveryPartnerId }),
    }),
};

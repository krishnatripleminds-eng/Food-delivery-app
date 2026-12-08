import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";
import type { PartnerRestaurant } from "@/services/partner-api-service";

export interface RestaurantPartnerChange {
  id: string;
  restaurantId: string;
  restaurantName: string;
  businessType: "RESTAURANT" | "HOTEL";
  eventType: string;
  entityType: string;
  entityId: string;
  changes: Record<string, unknown> | null;
  createdAt: string;
  actorName: string | null;
  actorEmail: string | null;
  actorRole: string | null;
  reviewStatus: "PENDING" | "APPROVED" | "REJECTED";
  reviewReason: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
}

export interface AdminRestaurantDetail {
  restaurant: PartnerRestaurant;
  account: {
    displayName: string | null;
    email: string | null;
    phone: string | null;
    status: string;
    createdAt: string;
  } | null;
  onboardingApplication: {
    details: {
      ownerName: string;
      phone: string;
      city: string;
      cuisine: string;
      address: string;
      fssaiNumber: string;
      panNumber: string;
      gstNumber?: string | null;
      bankAccount?: string | null;
      ifsc?: string | null;
      fssaiDocumentName?: string | null;
      panDocumentName?: string | null;
      restaurantPhotoName?: string | null;
      menuPhotoName?: string | null;
    };
    submittedAt: string;
  } | null;
  locations: Array<{
    id: string;
    label: string | null;
    addressLine1: string;
    addressLine2: string | null;
    locality: string | null;
    city: string;
    region: string;
    postalCode: string;
    countryCode: string;
    isPrimary: boolean;
  }>;
  menu: {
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
        dietaryType: string;
        customizationOptions: unknown;
        availability: string;
        publicationStatus: "DRAFT" | "PUBLISHED";
        displayOrder: number;
      }>;
    }>;
  };
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  });
  const payload = (await response.json().catch(() => null)) as
    | { message?: string }
    | PartnerRestaurant
    | PartnerRestaurant[]
    | RestaurantPartnerChange[]
    | null;
  if (!response.ok) {
    const message =
      !Array.isArray(payload) && payload && "message" in payload ? payload.message : null;
    throw new Error(message ?? "The Admin approval service could not complete this request.");
  }
  return payload as T;
}

export const adminRestaurantApiService = {
  list: () => request<PartnerRestaurant[]>("/admin/restaurants"),
  detail: (restaurantId: string) => request<AdminRestaurantDetail>(`/admin/restaurants/${restaurantId}/detail`),
  changes: () => request<RestaurantPartnerChange[]>("/admin/restaurants/changes"),
  reviewChange: (changeId: string, reviewStatus: "APPROVED" | "REJECTED", reviewReason?: string) =>
    request<Pick<RestaurantPartnerChange, "id" | "reviewStatus" | "reviewReason" | "reviewedBy" | "reviewedAt">>(`/admin/restaurants/changes/${changeId}/review`, {
      method: "PATCH",
      body: JSON.stringify({ reviewStatus, reviewReason }),
    }),
  updateApproval: (
    restaurantId: string,
    approvalStatus: "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED",
  ) =>
    request<PartnerRestaurant>(`/admin/restaurants/${restaurantId}/approval`, {
      method: "PATCH",
      body: JSON.stringify({ approvalStatus }),
    }),
};


export interface AdminRestaurantDetail {
  account: {
    email: string | null;
    status: string;
    createdAt: string;
  } | null;
  onboardingApplication: {
    id: string;
    submittedAt: string;
    details: {
      restaurantName: string;
      ownerName: string;
      phone: string;
      city: string;
      address: string;
      cuisine: string;
      fssaiNumber: string;
      panNumber: string;
      gstNumber?: string;
      bankAccount?: string;
      ifsc?: string;
      restaurantPhotoName?: string;
      menuPhotoName?: string;
      fssaiDocumentName?: string;
      panDocumentName?: string;
    };
  } | null;
}

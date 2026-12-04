import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";
import type { DeliveryReview } from "@/services/review-service";

/** Fired after a customer review is persisted so partner views can refresh immediately. */
export const REVIEW_UPDATED_EVENT = "mealora-review-updated";

export interface ReviewInput {
  restaurantRating: number;
  deliveryRating?: number | null;
  comment?: string | null;
  foodRatings?: Array<{ menuItemId: string; rating: number; comment?: string | null }>;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in to submit or view reviews.");
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok)
    throw new Error(
      (payload as { message?: string } | null)?.message ?? "Review service unavailable.",
    );
  return payload as T;
}

export const reviewApiService = {
  get: (orderId: string) =>
    request<DeliveryReview | null>(`/orders/${encodeURIComponent(orderId)}/review`),
  submit: (orderId: string, input: ReviewInput) =>
    request<DeliveryReview>(`/orders/${encodeURIComponent(orderId)}/review`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  listForPartner: () => request<DeliveryReview[]>("/partner/reviews"),
  replyForPartner: (reviewId: string, reply: string) =>
    request<DeliveryReview>(`/partner/reviews/${encodeURIComponent(reviewId)}/reply`, {
      method: "PATCH",
      body: JSON.stringify({ reply }),
    }),
  listForDeliveryPartner: () => request<DeliveryReview[]>("/delivery/reviews"),
  replyForDeliveryPartner: (reviewId: string, reply: string) =>
    request<DeliveryReview>(`/delivery/reviews/${encodeURIComponent(reviewId)}/reply`, {
      method: "PATCH",
      body: JSON.stringify({ reply }),
    }),
};

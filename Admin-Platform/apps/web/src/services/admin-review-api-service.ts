import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";

export type ReviewModerationStatus = "VISIBLE" | "HIDDEN";
export interface AdminReview {
  id: string;
  orderNumber: string;
  restaurantId: string;
  restaurantName: string;
  customerName: string;
  deliveryPartnerId?: string;
  deliveryPartnerName?: string;
  restaurantRating: number;
  deliveryRating?: number;
  comment: string;
  partnerReply?: string | null;
  partnerReplyAt?: string | null;
  moderationStatus: ReviewModerationStatus;
  moderationReason?: string | null;
  moderatedAt?: string | null;
  createdAt: string;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message ?? "Review management request failed.");
  return payload as T;
}

export const adminReviewApiService = {
  list: () => request<AdminReview[]>("/admin/reviews"),
  moderate: (reviewId: string, status: ReviewModerationStatus, reason?: string) =>
    request<{ id: string; moderationStatus: ReviewModerationStatus; moderationReason: string | null }>(`/admin/reviews/${reviewId}/moderation`, {
      method: "PATCH", body: JSON.stringify({ status, reason: reason || null }),
    }),
  remove: (reviewId: string) => request<{ id: string; deleted: boolean }>(`/admin/reviews/${reviewId}`, { method: "DELETE" }),
};

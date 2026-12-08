import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";

export type DeliveryApplicationStatus = "DRAFT" | "SUBMITTED" | "APPROVED" | "REJECTED" | "SUSPENDED";
export interface DeliveryApplication {
  id: string; userId: string; fullName: string; phone: string; city: string; vehicleType: string;
  vehicleNumber: string; licenceNumber: string; emergencyContact: string; bankAccountName: string; bankAccountNumber: string; bankIfsc: string; bankName: string; approvalStatus: DeliveryApplicationStatus;
  submittedAt: string | null; rejectionReason: string | null; email?: string | null;
  accountName?: string | null; accountPhone?: string | null; accountStatus?: string | null; accountCreatedAt?: string | null;
}
export interface DeliveryOnboardingState { user: { id: string; status: string; displayName: string | null; email: string | null }; application: DeliveryApplication | null }

async function request<T>(path: string, init?: RequestInit) {
  const token = await firebaseAuthService.getIdToken(true);
  if (!token) throw new Error("Sign in to continue your delivery-partner application.");
  const response = await fetch(`${apiConfig.baseUrl}${path}`, { ...init, headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...init?.headers } });
  const body = await response.json().catch(() => null) as { message?: string } | T | null;
  if (!response.ok) throw new Error(body && typeof body === "object" && "message" in body ? String(body.message) : "The delivery onboarding service is unavailable.");
  return body as T;
}

export const deliveryOnboardingApiService = {
  mine: () => request<DeliveryOnboardingState>("/delivery/onboarding/me"),
  submit: (input: Omit<DeliveryApplication, "id" | "userId" | "approvalStatus" | "submittedAt" | "rejectionReason" | "email">) => request<DeliveryApplication>("/delivery/onboarding/submit", { method: "POST", body: JSON.stringify(input) }),
  listForAdmin: () => request<DeliveryApplication[]>("/admin/delivery-partners"),
  review: (id: string, decision: "APPROVED" | "REJECTED" | "SUSPENDED", rejectionReason?: string) => request<DeliveryApplication>(`/admin/delivery-partners/${id}/approval`, { method: "PATCH", body: JSON.stringify({ decision, rejectionReason }) }),
};

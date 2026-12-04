import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";

export interface AdminOverviewData {
  period: { from: string; to: string };
  orders: {
    total: number;
    completed: number;
    cancelled: number;
    byStatus: Array<{ status: string; count: number }>;
  };
  financials: {
    grossOrderValueMinor: number;
    recordedPlatformFeeMinor: number;
    successfulOnlineCollectionsMinor: number;
    refundedMinor: number;
    codOrderValueMinor: number;
  };
  delivery: {
    active: number;
    byStatus: Array<{ status: string; count: number }>;
  };
  recentOrders: Array<{
    orderNumber: string;
    restaurantName: string;
    totalMinor: number;
    status: string;
    paymentState: string;
    createdAt: string;
  }>;
}

export async function loadAdminOverview(from?: Date, to?: Date) {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  const params = new URLSearchParams();
  if (from) params.set("from", from.toISOString());
  if (to) params.set("to", to.toISOString());
  const response = await fetch(`${apiConfig.baseUrl}/admin/restaurants/overview?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = (await response.json().catch(() => null)) as
    | { message?: string }
    | AdminOverviewData
    | null;
  if (!response.ok) {
    throw new Error(
      payload && "message" in payload && payload.message
        ? payload.message
        : "The Admin overview service could not complete this request.",
    );
  }
  return payload as AdminOverviewData;
}

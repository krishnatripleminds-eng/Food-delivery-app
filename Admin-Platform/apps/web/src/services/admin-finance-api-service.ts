import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";

export interface AdminFinanceData {
  summary: {
    grossOrderValueMinor: number;
    recordedPlatformFeeMinor: number;
    capturedMinor: number;
    pendingMinor: number;
    failedMinor: number;
    refundedMinor: number;
  };
  pagination: { page: number; pageSize: number; total: number; pages: number };
  records: Array<{
    paymentReference: string;
    providerReference: string | null;
    orderReference: string;
    restaurant: string;
    paymentMethod: string;
    amountMinor: number;
    currency: string;
    paymentStatus: string;
    orderStatus: string;
    createdAt: string;
    updatedAt: string;
    amountMatchesOrder: boolean;
    currencyMatchesOrder: boolean;
  }>;
  reconciliation: {
    amountOrCurrencyMismatches: number;
    capturedOnClosedOrders: number;
    refundStateMismatches: number;
  };
  cod: {
    orderCount: number;
    orderValueMinor: number;
    deliveredCount: number;
    cancelledCount: number;
    collectionStatus: "UNAVAILABLE";
  };
}

export interface AdminSettlementReadiness {
  pagination: { page: number; pageSize: number; total: number; pages: number };
  merchants: Array<{
    restaurantId: string;
    restaurant: string;
    orderCount: number;
    eligibleCapturedMinor: number;
    recordedPlatformFeeMinor: number;
    recordedRefundMinor: number;
    codAwaitingCollectionMinor: number;
    deliveredCodCount: number;
    exclusions: string[];
    exclusionCounts: {
      uncapturedOnline: number;
      duplicateCaptured: number;
      amountMismatch: number;
      currencyMismatch: number;
      refundEvidenceMissing: number;
    };
    payable: { status: "AVAILABLE" | "UNAVAILABLE"; amountMinor?: number; currency?: string; reason: string };
  }>;
}

async function adminSettlementMutation(path: string, body: Record<string, unknown>) {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  const response = await fetch(`${apiConfig.baseUrl}/admin/finance/settlements/${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => null)) as { message?: string } | Record<string, unknown> | null;
  const message = payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string" ? payload.message : "Settlement operation failed.";
  if (!response.ok) throw new Error(message);
  return payload;
}

export function createAdminSettlementBatch(input: { restaurantId: string; from: string; to: string }) {
  return adminSettlementMutation("batches", input);
}

export function approveAdminSettlementBatch(batchId: string, reason: string) {
  return adminSettlementMutation(`batches/${encodeURIComponent(batchId)}/approve`, { reason });
}

export function markAdminSettlementPaid(batchId: string, externalPayoutReference: string, reason: string) {
  return adminSettlementMutation(`batches/${encodeURIComponent(batchId)}/mark-paid`, { externalPayoutReference, reason });
}

export function recordAdminCodCollection(input: { orderId: string; amountMinor: number; currency?: string; evidenceType: string; evidenceReference?: string; notes?: string }) {
  return adminSettlementMutation(`cod/${encodeURIComponent(input.orderId)}/collection`, input);
}

export async function loadAdminSettlementBatches(filters: { restaurantId?: string; status?: string; page?: number; pageSize?: number } = {}) {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => { if (value !== undefined && value !== "") params.set(key, String(value)); });
  const response = await fetch(`${apiConfig.baseUrl}/admin/finance/settlements/batches?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  const payload = await response.json().catch(() => null) as { message?: string } | Record<string, unknown> | null;
  const message = payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string" ? payload.message : "Settlement batches could not be loaded.";
  if (!response.ok) throw new Error(message);
  return payload as { pagination: { page: number; pageSize: number; total: number; pages: number }; batches: Array<Record<string, unknown>> };
}

export type AdminFinanceFilters = {
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
  status?: string;
  paymentMethod?: string;
  orderReference?: string;
  restaurant?: string;
};

export async function loadAdminFinance(filters: AdminFinanceFilters = {}) {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const response = await fetch(`${apiConfig.baseUrl}/admin/finance?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = (await response.json().catch(() => null)) as
    | { message?: string }
    | AdminFinanceData
    | null;
  if (!response.ok) {
    throw new Error(
      payload && "message" in payload && payload.message
        ? payload.message
        : "The Admin finance service could not complete this request.",
    );
  }
  return payload as AdminFinanceData;
}

export async function loadAdminSettlementReadiness(
  filters: AdminFinanceFilters & { restaurantId?: string } = {},
) {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const response = await fetch(`${apiConfig.baseUrl}/admin/finance/settlements?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const payload = (await response.json().catch(() => null)) as
    | { message?: string }
    | AdminSettlementReadiness
    | null;
  if (!response.ok) {
    throw new Error(
      payload && "message" in payload && payload.message
        ? payload.message
        : "The settlement-readiness service could not complete this request.",
    );
  }
  return payload as AdminSettlementReadiness;
}

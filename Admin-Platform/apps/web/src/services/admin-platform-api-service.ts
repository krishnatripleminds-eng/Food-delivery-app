import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";

export interface PlatformConfiguration { id: string; platformName: string; defaultCurrency: string; serviceRadiusKm: number; discoveryEnabled: boolean; customerCancellationWindowMinutes: number; updatedAt: string; }
export interface PlatformContentItem {
  id: string;
  kind: string;
  sectionKey: string | null;
  title: string | null;
  label: string | null;
  body: string | null;
  destination: string | null;
  displayOrder: number;
  visible: boolean;
  published: boolean;
  updatedAt: string;
}
export interface PlatformRule {
  id: string;
  name: string;
  kind: "FIXED" | "PERCENT";
  amountMinor: number | null;
  rateBasisPoints: number | null;
  applicability: string;
  startsAt: string;
  endsAt: string | null;
  priority: number;
  active: boolean;
}
export interface PlatformCategory { id: string; name: string; classification: string; description: string | null; active: boolean; displayOrder: number; }
export interface ServiceZoneCoordinate {
  latitude: number;
  longitude: number;
}

export interface ServiceZone {
  id: string;
  name: string;
  city: string;
  radiusKm: number;
  active: boolean;
  coordinate?: ServiceZoneCoordinate;
  isDemo?: boolean;
  latitude?: number | null;
  longitude?: number | null;
}
export interface PlatformOffer { id: string; title: string; description: string | null; discountMinor: number | null; discountPercent: number | null; startsAt: string; endsAt: string; active: boolean; published?: boolean; displayPriority?: number; bannerText?: string | null; couponCode?: string | null; }

function apiBaseCandidates() {
  const configured = apiConfig.baseUrl.replace(/\/$/, "");
  const candidates = [configured];
  try {
    const parsed = new URL(configured);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      parsed.hostname = parsed.hostname === "localhost" ? "127.0.0.1" : "localhost";
      candidates.push(parsed.toString().replace(/\/$/, ""));
    }
  } catch {
    // apiConfig is validated at startup; retain the configured URL if parsing
    // is unavailable in an unusual runtime.
  }
  return [...new Set(candidates)];
}

async function request<T>(path: string, init?: RequestInit) {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in with a Platform Admin account.");
  let response: Response | null = null;
  let lastNetworkError: unknown;
  for (const baseUrl of apiBaseCandidates()) {
    try {
      response = await fetch(`${baseUrl}${path}`, {
        ...init,
        headers: {
          Authorization: `Bearer ${token}`,
          ...(init?.body ? { "Content-Type": "application/json" } : {}),
          ...init?.headers,
        },
      });
      break;
    } catch (reason) {
      lastNetworkError = reason;
    }
  }
  if (!response) {
    throw new Error(
      lastNetworkError instanceof TypeError
        ? "The Admin platform service could not be reached. Check that the API is running and try again."
        : "The Admin platform service could not complete this request.",
    );
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) throw new Error(payload?.message ?? "The Admin platform service could not complete this request.");
  return payload as T;
}
export const adminPlatformApiService = {
  seedDemo: () => request<{ seeded: boolean; message: string; output?: string }>("/admin/platform/demo-seed", { method: "POST", body: JSON.stringify({}) }),
  configuration: () => request<PlatformConfiguration>("/admin/platform/configuration"),
  updateConfiguration: (body: Pick<PlatformConfiguration, "platformName" | "defaultCurrency" | "serviceRadiusKm" | "discoveryEnabled" | "customerCancellationWindowMinutes">) => request<PlatformConfiguration>("/admin/platform/configuration", { method: "PATCH", body: JSON.stringify(body) }),
  content: () => request<PlatformContentItem[]>("/admin/platform/content"),
  createContent: (body: Partial<PlatformContentItem>) => request<PlatformContentItem>("/admin/platform/content", { method: "POST", body: JSON.stringify(body) }),
  updateContent: (id: string, body: Partial<PlatformContentItem>) => request<PlatformContentItem>(`/admin/platform/content/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  feeRules: () => request<PlatformRule[]>("/admin/platform/fees"),
  taxRules: () => request<PlatformRule[]>("/admin/platform/taxes"),
  createFeeRule: (body: Record<string, unknown>) => request<PlatformRule>("/admin/platform/fees", { method: "POST", body: JSON.stringify(body) }),
  updateFeeRule: (id: string, body: Record<string, unknown>) => request<PlatformRule>(`/admin/platform/fees/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  createTaxRule: (body: Record<string, unknown>) => request<PlatformRule>("/admin/platform/taxes", { method: "POST", body: JSON.stringify(body) }),
  updateTaxRule: (id: string, body: Record<string, unknown>) => request<PlatformRule>(`/admin/platform/taxes/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  categories: () => request<PlatformCategory[]>("/admin/platform/categories"),
  createCategory: (body: Partial<PlatformCategory>) => request<PlatformCategory>("/admin/platform/categories", { method: "POST", body: JSON.stringify(body) }),
  updateCategory: (id: string, body: Partial<PlatformCategory>) => request<PlatformCategory>(`/admin/platform/categories/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  zones: () => request<ServiceZone[]>("/admin/platform/service-zones"),
  createZone: (body: Partial<ServiceZone>) => request<ServiceZone>("/admin/platform/service-zones", { method: "POST", body: JSON.stringify(body) }),
  updateZone: (id: string, body: Partial<ServiceZone>) => request<ServiceZone>(`/admin/platform/service-zones/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  offers: () => request<PlatformOffer[]>("/admin/platform/offers"),
  createOffer: (body: Partial<PlatformOffer>) => request<PlatformOffer>("/admin/platform/offers", { method: "POST", body: JSON.stringify(body) }),
  updateOffer: (id: string, body: Partial<PlatformOffer>) => request<PlatformOffer>(`/admin/platform/offers/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
};

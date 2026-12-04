import { publicConfig } from "@/config/public-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";

export interface CustomerProfile {
  id: string;
  firebaseUid: string;
  role: string;
  status: string;
  email: string | null;
  phone: string | null;
  displayName: string | null;
  createdAt: string;
  updatedAt: string;
}

export type FoodPreference = "VEG" | "NON_VEG" | "BOTH";

export interface CustomerPreferences {
  foodPreference: FoodPreference | null;
  foodInterests: string[];
  preferencesCompleted: boolean;
}

export interface SavedAddress {
  id: string;
  label: "HOME" | "WORK" | "OTHER";
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string | null;
  landmark?: string | null;
  locality?: string | null;
  city: string;
  district?: string | null;
  state: string;
  postalCode: string;
  countryCode: string;
  latitude?: number | null;
  longitude?: number | null;
  source: "CURRENT_LOCATION" | "SEARCH" | "MANUAL";
  isDefault: boolean;
}

export type SavedAddressInput = Omit<SavedAddress, "id" | "isDefault"> & {
  isDefault?: boolean;
};

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new Error("Sign in to manage your account.");
  const requestInit: RequestInit = {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  };
  let response: Response;
  try {
    response = await fetch(`${publicConfig.apiBaseUrl}${path}`, requestInit);
  } catch (reason) {
    if (!(reason instanceof TypeError)) throw reason;
    await new Promise((resolve) => window.setTimeout(resolve, 350));
    try {
      response = await fetch(`${publicConfig.apiBaseUrl}${path}`, requestInit);
    } catch {
      throw new Error("The account service is temporarily unavailable. Please try again.");
    }
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new Error(body?.message ?? "We could not update your account. Try again.");
  }
  return (await response.json()) as T;
}

export const customerAccountService = {
  getProfile: () => request<CustomerProfile>("/users/me"),
  updateProfile: (input: { displayName?: string; email?: string; phone?: string }) =>
    request<CustomerProfile>("/users/me", { method: "PATCH", body: JSON.stringify(input) }),
  getPreferences: () => request<CustomerPreferences>("/users/me/preferences"),
  updatePreferences: (input: { foodPreference: FoodPreference | null; foodInterests: string[] }) =>
    request<CustomerPreferences>("/users/me/preferences", {
      method: "PATCH",
      body: JSON.stringify(input),
    }),
  listAddresses: () => request<SavedAddress[]>("/addresses"),
  createAddress: (input: SavedAddressInput) =>
    request<SavedAddress>("/addresses", { method: "POST", body: JSON.stringify(input) }),
  updateAddress: (id: string, input: Partial<SavedAddressInput>) =>
    request<SavedAddress>(`/addresses/${id}`, { method: "PATCH", body: JSON.stringify(input) }),
  removeAddress: (id: string) =>
    request<{ deleted: boolean }>(`/addresses/${id}`, { method: "DELETE" }),
  setDefaultAddress: (id: string) =>
    request<SavedAddress>(`/addresses/${id}/default`, { method: "POST" }),
};

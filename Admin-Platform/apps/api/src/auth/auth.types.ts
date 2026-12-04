export type UserRole = "CUSTOMER" | "MERCHANT" | "WORKER" | "DELIVERY_PARTNER" | "ADMIN";
export type UserStatus = "ACTIVE" | "SUSPENDED" | "DISABLED" | "PENDING";

export interface VerifiedPrincipal {
  firebaseUid: string;
  email?: string;
  phone?: string;
  displayName?: string;
  platformRole?: "ADMIN";
}

export interface ApplicationIdentity {
  id: string;
  firebaseUid: string;
  role: UserRole;
  status: UserStatus;
  email: string | null;
  phone: string | null;
  displayName: string | null;
  foodPreference: string | null;
  foodInterests: string[];
  preferencesCompleted: boolean;
  createdAt: string;
  updatedAt: string;
}

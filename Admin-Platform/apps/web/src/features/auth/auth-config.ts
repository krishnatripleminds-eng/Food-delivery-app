import type { UserRole } from "@/types/auth";

export const landingAuthRoutes = { login: "/login", signup: "/signup" } as const;

export const roleValues: UserRole[] = [
  "CUSTOMER",
  "MERCHANT",
  "WORKER",
  "DELIVERY_PARTNER",
  "ADMIN",
];

export function parseRole(value?: string | string[]): UserRole {
  const candidate = Array.isArray(value) ? value[0] : value;
  const normalized = candidate?.toLocaleUpperCase();
  if (normalized === "DELIVERY") return "DELIVERY_PARTNER";
  return roleValues.includes(normalized as UserRole) ? (normalized as UserRole) : "CUSTOMER";
}

export function authRoute(view: "login" | "signup" | "verify", role: UserRole) {
  const roleValue = role === "DELIVERY_PARTNER" ? "delivery" : role.toLocaleLowerCase();
  return role === "CUSTOMER" && view !== "verify" ? `/${view}` : `/${view}?role=${roleValue}`;
}

export const roleContext: Record<UserRole, { eyebrow: string; title: string; detail: string }> = {
  CUSTOMER: {
    eyebrow: "Customer account",
    title: "Your favourites, addresses and orders in one place.",
    detail: "A quick, familiar sign-in for people ordering food.",
  },
  MERCHANT: {
    eyebrow: "Restaurant Partner access",
    title: "Manage your restaurant or hotel kitchen.",
    detail: "Restaurant and hotel are business types within one Restaurant Partner account.",
  },
  WORKER: {
    eyebrow: "Worker and staff access",
    title: "Sign in with your restaurant-provided details.",
    detail: "Staff access is invitation-based and belongs to a Restaurant Partner.",
  },
  DELIVERY_PARTNER: {
    eyebrow: "Delivery partner access",
    title: "Continue your delivery partner journey.",
    detail: "Use your provisioned account to manage requests and active deliveries.",
  },
  ADMIN: {
    eyebrow: "Private administrative access",
    title: "Restricted platform operations sign-in.",
    detail: "There is no public administrator registration. Access is provisioned securely.",
  },
};

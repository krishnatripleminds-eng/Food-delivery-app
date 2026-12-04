import {
  browserLocalPersistence,
  type ConfirmationResult,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  getRedirectResult,
  RecaptchaVerifier,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPhoneNumber,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
} from "firebase/auth";
import { getFirebaseAuth } from "@/config/firebase-client";
import { publicConfig } from "@/config/public-config";

export type FirebaseAuthErrorCode =
  | "INVALID_EMAIL"
  | "INVALID_CREDENTIALS"
  | "INVALID_OTP"
  | "EXPIRED_OTP"
  | "TOO_MANY_REQUESTS"
  | "NETWORK_ERROR"
  | "CANCELLED"
  | "CONFIGURATION_ERROR"
  | "EMAIL_EXISTS"
  | "UNKNOWN";

export class FirebaseAuthError extends Error {
  constructor(
    readonly code: FirebaseAuthErrorCode,
    message: string,
  ) {
    super(message);
  }
}

let confirmation: ConfirmationResult | null = null;
let recaptcha: RecaptchaVerifier | null = null;

async function fetchApplicationApi(path: string, init?: RequestInit) {
  const configuredBase = publicConfig.apiBaseUrl;
  // Local development is commonly opened through either loopback hostname.
  // Try the configured endpoint first, then the equivalent loopback host so a
  // stale Next.js environment value cannot make auth appear unavailable.
  const candidates = [configuredBase];
  try {
    const parsed = new URL(configuredBase);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      parsed.hostname = parsed.hostname === "localhost" ? "127.0.0.1" : "localhost";
      candidates.push(parsed.toString().replace(/\/$/, ""));
    }
  } catch {
    // publicConfig validates the URL; retain the normal error path defensively.
  }
  for (let attempt = 0; attempt < 3; attempt += 1) {
    for (const base of candidates) {
      try {
        return await fetch(`${base}${path}`, init);
      } catch {
        // Try the alternate loopback host before backing off and retrying.
      }
    }
    if (attempt === 2) {
      throw new FirebaseAuthError(
        "NETWORK_ERROR",
        "The account service is unavailable. Check that the API is running and try again.",
      );
    }
    await new Promise<void>((resolve) => {
      globalThis.setTimeout(resolve, 250 * 2 ** attempt);
    });
  }
  throw new FirebaseAuthError("NETWORK_ERROR", "The account service is unavailable. Try again.");
}

export function normalizeFirebaseAuthError(error: unknown): FirebaseAuthError {
  const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
  if (
    code.includes("email-already-in-use") ||
    code.includes("email-exists") ||
    code.includes("EMAIL_EXISTS")
  ) {
    return new FirebaseAuthError(
      "EMAIL_EXISTS",
      "An account with this email already exists. Sign in instead.",
    );
  }
  if (code.includes("invalid-email"))
    return new FirebaseAuthError("INVALID_EMAIL", "Enter a valid email address.");
  if (code.includes("invalid-credential") || code.includes("wrong-password")) {
    return new FirebaseAuthError("INVALID_CREDENTIALS", "Those sign-in details are not correct.");
  }
  if (code.includes("invalid-verification-code"))
    return new FirebaseAuthError("INVALID_OTP", "That code is not correct.");
  if (code.includes("code-expired"))
    return new FirebaseAuthError("EXPIRED_OTP", "That code has expired. Request a new one.");
  if (code.includes("too-many-requests"))
    return new FirebaseAuthError("TOO_MANY_REQUESTS", "Too many attempts. Try again later.");
  if (code.includes("operation-not-allowed"))
    return new FirebaseAuthError(
      "CONFIGURATION_ERROR",
      "Google sign-in is not enabled for this Firebase project.",
    );
  if (code.includes("unauthorized-domain"))
    return new FirebaseAuthError(
      "CONFIGURATION_ERROR",
      "This website domain is not authorized for Firebase Google sign-in.",
    );
  if (code.includes("invalid-api-key") || code.includes("app-not-authorized"))
    return new FirebaseAuthError(
      "CONFIGURATION_ERROR",
      "The Firebase web configuration does not match this project.",
    );
  if (code.includes("popup-blocked"))
    return new FirebaseAuthError(
      "UNKNOWN",
      "Your browser blocked the Google sign-in window. Allow pop-ups and try again.",
    );
  if (code.includes("account-exists-with-different-credential"))
    return new FirebaseAuthError(
      "INVALID_CREDENTIALS",
      "This email is already linked to another sign-in method. Use that method first.",
    );
  if (code.includes("popup-closed") || code.includes("cancelled-popup-request"))
    return new FirebaseAuthError("CANCELLED", "Sign-in was cancelled.");
  if (code.includes("network-request-failed"))
    return new FirebaseAuthError("NETWORK_ERROR", "Check your connection and try again.");
  if (code.includes("configuration"))
    return new FirebaseAuthError(
      "CONFIGURATION_ERROR",
      "Authentication is not configured for this environment.",
    );
  return new FirebaseAuthError("UNKNOWN", "We could not complete sign-in. Try again.");
}

export const firebaseAuthService = {
  async signInWithEmail(email: string, password: string) {
    try {
      const credential = await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
      return credential.user;
    } catch (error) {
      throw normalizeFirebaseAuthError(error);
    }
  },
  async signUpWithEmail(email: string, password: string, displayName?: string) {
    try {
      const credential = await createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
      if (displayName) await updateProfile(credential.user, { displayName });
      await sendEmailVerification(credential.user);
      return credential.user;
    } catch (error) {
      throw normalizeFirebaseAuthError(error);
    }
  },
  async signInWithGoogle() {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      const auth = getFirebaseAuth();
      await setPersistence(auth, browserLocalPersistence);
      const credential = await signInWithPopup(auth, provider);
      return credential.user;
    } catch (error) {
      const code = typeof error === "object" && error && "code" in error ? String(error.code) : "";
      if (
        code.includes("popup-blocked") ||
        code.includes("operation-not-supported-in-this-environment")
      ) {
        try {
          window.localStorage.setItem("food-delivery.google-redirect-pending", "1");
          await signInWithRedirect(getFirebaseAuth(), provider);
          return null;
        } catch (redirectError) {
          window.localStorage.removeItem("food-delivery.google-redirect-pending");
          throw normalizeFirebaseAuthError(redirectError);
        }
      }
      throw normalizeFirebaseAuthError(error);
    }
  },
  async consumeGoogleRedirectResult() {
    try {
      const auth = getFirebaseAuth();
      return (await getRedirectResult(auth))?.user ?? auth.currentUser;
    } catch (error) {
      throw normalizeFirebaseAuthError(error);
    }
  },
  async sendPhoneOtp(phoneNumber: string, container: HTMLElement) {
    try {
      recaptcha?.clear();
      recaptcha = new RecaptchaVerifier(getFirebaseAuth(), container, { size: "invisible" });
      confirmation = await signInWithPhoneNumber(getFirebaseAuth(), phoneNumber, recaptcha);
    } catch (error) {
      throw normalizeFirebaseAuthError(error);
    }
  },
  async verifyPhoneOtp(code: string) {
    if (!confirmation)
      throw new FirebaseAuthError("EXPIRED_OTP", "Request a new verification code.");
    try {
      const credential = await confirmation.confirm(code);
      confirmation = null;
      return credential.user;
    } catch (error) {
      throw normalizeFirebaseAuthError(error);
    }
  },
  async resetPassword(email: string) {
    try {
      await sendPasswordResetEmail(getFirebaseAuth(), email);
    } catch (error) {
      throw normalizeFirebaseAuthError(error);
    }
  },
  async confirmPasswordReset(code: string, password: string) {
    try {
      await confirmPasswordReset(getFirebaseAuth(), code, password);
    } catch (error) {
      throw normalizeFirebaseAuthError(error);
    }
  },
  async signOut() {
    await signOut(getFirebaseAuth());
  },
  currentUser() {
    return getFirebaseAuth().currentUser;
  },
  async sendEmailVerification() {
    const user = getFirebaseAuth().currentUser;
    if (!user)
      throw new FirebaseAuthError("INVALID_CREDENTIALS", "Sign in again to verify your email.");
    try {
      await sendEmailVerification(user);
    } catch (error) {
      throw normalizeFirebaseAuthError(error);
    }
  },
  async getIdToken(forceRefresh = false) {
    return (await getFirebaseAuth().currentUser?.getIdToken(forceRefresh)) ?? null;
  },
  async syncApplicationIdentity() {
    let token = await this.getIdToken();
    if (!token) return { authenticated: false as const, user: null };
    let response = await fetchApplicationApi("/auth/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.status === 401) {
      const refreshedToken = await this.getIdToken(true);
      if (refreshedToken && refreshedToken !== token) {
        token = refreshedToken;
        response = await fetchApplicationApi("/auth/me", {
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    }
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string } | null;
      if (response.status >= 500 || payload?.message?.toLowerCase() === "internal server error") {
        throw new FirebaseAuthError(
          "NETWORK_ERROR",
          "The account service is unavailable right now. Please try again when the local API and database are running.",
        );
      }
      throw new Error(
        payload?.message ?? "Your sign-in could not be synchronized with the account service.",
      );
    }
    return (await response.json()) as { authenticated: boolean; user: unknown };
  },
  async registerRestaurantPartner() {
    const token = await this.getIdToken(true);
    if (!token) throw new Error("Sign in before registering as a Restaurant Partner.");
    const response = await fetchApplicationApi("/auth/partner/register", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = (await response.json().catch(() => null)) as {
      message?: string;
      registered?: boolean;
      user?: { role?: string };
    } | null;
    if (!response.ok || payload?.user?.role !== "MERCHANT") {
      throw new Error(
        payload?.message ?? "Restaurant Partner registration could not be completed.",
      );
    }
    return payload;
  },
  async registerDeliveryPartner() {
    const token = await this.getIdToken(true);
    if (!token) throw new Error("Sign in before registering as a Delivery Partner.");
    const response = await fetchApplicationApi("/auth/delivery/register", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    const payload = (await response.json().catch(() => null)) as {
      message?: string;
      registered?: boolean;
      user?: { role?: string };
    } | null;
    if (!response.ok || payload?.user?.role !== "DELIVERY_PARTNER") {
      throw new Error(payload?.message ?? "Delivery Partner registration could not be completed.");
    }
    return payload;
  },
};

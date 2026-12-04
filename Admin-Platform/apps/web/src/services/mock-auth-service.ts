import { buildProfileCompletionState } from "@/features/auth/profile-fields";
import type { AuthService } from "@/services/auth-service";
import type {
  AuthProfilePreview,
  AuthProvider,
  ChallengePreview,
  LoginRequest,
  PasswordResetRequest,
  ProviderAuthResult,
  ResetPasswordRequest,
  SignupRequest,
  UserRole,
  VerificationRequest,
} from "@/types/auth";

const MOCK_DELAY_MS = 450;
const challenge: ChallengePreview = { channelHint: "your contact method", expiresInSeconds: 30 };

function wait() {
  return new Promise<void>((resolve) => globalThis.setTimeout(resolve, MOCK_DELAY_MS));
}

function profile(role: UserRole, displayName = "Food lover"): AuthProfilePreview {
  return { displayName, role };
}

function providerResult(
  provider: "GOOGLE" | "APPLE",
  scenario: "PROFILE_INCOMPLETE" | "SUCCESS" | "CANCELLED" | "ERROR" | "ACCOUNT_LINK_REQUIRED",
): ProviderAuthResult {
  if (scenario === "CANCELLED") {
    return {
      status: "CANCELLED",
      provider,
      missingFields: [],
      message: "Provider sign-in was cancelled.",
    };
  }
  if (scenario === "ERROR") {
    return {
      status: "ERROR",
      provider,
      missingFields: [],
      message: "The mock provider could not complete sign-in.",
    };
  }
  if (scenario === "ACCOUNT_LINK_REQUIRED") {
    return {
      status: "ACCOUNT_LINK_REQUIRED",
      provider,
      missingFields: [],
      message:
        "This account is already linked to another login method. Sign in with Google to continue.",
    };
  }
  if (scenario === "PROFILE_INCOMPLETE") {
    return {
      status: "PROFILE_INCOMPLETE",
      provider,
      user: {
        displayName: provider === "GOOGLE" ? "Aarav" : "Food lover",
        email: provider === "GOOGLE" ? "aarav@example.com" : undefined,
        emailIsPrivate: provider === "APPLE",
        role: "CUSTOMER",
      },
      missingFields: ["phoneNumber", "deliveryAddress"],
    };
  }
  return {
    status: "AUTHENTICATED",
    provider,
    user: {
      displayName: provider === "GOOGLE" ? "Aarav" : "Food lover",
      email: provider === "GOOGLE" ? "aarav@example.com" : undefined,
      emailIsPrivate: provider === "APPLE",
      role: "CUSTOMER",
    },
    missingFields: [],
  };
}

export const mockAuthService: AuthService = {
  async login(request: LoginRequest) {
    await wait();
    if (request.identifier.toLocaleLowerCase().includes("invalid")) {
      return {
        ok: false,
        status: "error",
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Those details do not match our mock account. Check them and try again.",
        },
      };
    }
    return { ok: true, status: "success", data: profile(request.role) };
  },

  async loginWithEmail(request: LoginRequest) {
    return this.login(request);
  },

  async signInWithGoogle(scenario = "PROFILE_INCOMPLETE") {
    await wait();
    return providerResult("GOOGLE", scenario);
  },

  async signInWithApple(scenario = "SUCCESS") {
    await wait();
    return providerResult("APPLE", scenario);
  },

  async signInWithPhone(phoneNumber: string) {
    await wait();
    if (phoneNumber.replace(/\D/g, "").endsWith("0000")) {
      return {
        status: "RATE_LIMITED",
        channelHint: "your mobile number",
        expiresInSeconds: 0,
        message: "Too many mock attempts. Try another number.",
      };
    }
    return { status: "CODE_SENT", channelHint: "your mobile number", expiresInSeconds: 30 };
  },

  async signInWithPasskey(scenario = "NOT_AVAILABLE") {
    await wait();
    return scenario === "SUCCESS"
      ? {
          status: "AUTHENTICATED",
          provider: "PASSKEY",
          user: { displayName: "Food lover", role: "CUSTOMER" },
          missingFields: [],
        }
      : {
          status: "NOT_AVAILABLE",
          provider: "PASSKEY",
          missingFields: [],
          message: "Passkey is not available in this frontend demonstration.",
        };
  },

  async signInWithProvider(provider: AuthProvider) {
    if (provider === "GOOGLE") return this.signInWithGoogle();
    if (provider === "APPLE") return this.signInWithApple();
    if (provider === "PASSKEY") return this.signInWithPasskey();
    return {
      status: "ERROR",
      provider,
      missingFields: [],
      message: "Use the dedicated email or mobile flow for this method.",
    };
  },

  async signup(_request: SignupRequest) {
    await wait();
    return { ok: true, status: "verification_required", data: challenge };
  },

  async requestPasswordReset(request: PasswordResetRequest) {
    await wait();
    if (request.identifier.toLocaleLowerCase().includes("error")) {
      return {
        ok: false,
        status: "error",
        error: { code: "REQUEST_FAILED", message: "We could not start the mock reset flow." },
      };
    }
    return { ok: true, status: "verification_required", data: challenge };
  },

  async resetPassword(_request: ResetPasswordRequest) {
    await wait();
    return { ok: true, status: "success", data: { completed: true } };
  },

  async verifyChallenge(request: VerificationRequest) {
    await wait();
    if (request.code === "000000") {
      return {
        ok: false,
        status: "error",
        error: {
          code: "EXPIRED_CHALLENGE",
          message: "That mock code has expired. Request a new one.",
        },
      };
    }
    if (request.code !== "123456") {
      return {
        ok: false,
        status: "error",
        error: {
          code: "INVALID_CHALLENGE",
          message: "That code is not correct. Try 123456 for this demo.",
        },
      };
    }
    return { ok: true, status: "success", data: profile(request.role) };
  },

  async resendChallenge(_role: UserRole) {
    await wait();
    return { ok: true, status: "verification_required", data: challenge };
  },

  async getProfileCompletion(source: AuthProvider = "GOOGLE") {
    await wait();
    if (source === "APPLE" || source === "PASSKEY") return buildProfileCompletionState([], []);
    return buildProfileCompletionState(["phoneNumber", "deliveryAddress"]);
  },

  async completeProfile(request) {
    await wait();
    const requested = ["phoneNumber", "deliveryAddress"] as const;
    const completed = requested.filter((key) => {
      const value = request.values[key];
      return typeof value === "string" && value.trim().length > 0;
    });
    return buildProfileCompletionState([...requested], completed, request.skippedFields);
  },

  async saveProfileProgress(request) {
    return this.completeProfile(request);
  },
};

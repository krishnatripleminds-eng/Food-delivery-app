import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockAuthService } from "@/services/mock-auth-service";

describe("mock authentication service", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  async function settle<T>(promise: Promise<T>) {
    await vi.runAllTimersAsync();
    return promise;
  }

  it("returns a typed login success without persisting the password", async () => {
    const result = await settle(
      mockAuthService.login({
        identifier: "person@example.com",
        password: "Example123",
        rememberMe: true,
        role: "CUSTOMER",
      }),
    );
    expect(result).toMatchObject({ ok: true, status: "success", data: { role: "CUSTOMER" } });
    expect(JSON.stringify(result)).not.toContain("Example123");
  });

  it("returns a typed login failure", async () => {
    const result = await settle(
      mockAuthService.login({
        identifier: "invalid@example.com",
        password: "Example123",
        rememberMe: false,
        role: "MERCHANT",
      }),
    );
    expect(result).toMatchObject({ ok: false, error: { code: "INVALID_CREDENTIALS" } });
  });

  it("creates verification-required signup and password-reset states", async () => {
    const signup = await settle(
      mockAuthService.signup({
        role: "CUSTOMER",
        name: "Person",
        email: "person@example.com",
        password: "Example123",
        acceptedTerms: true,
      }),
    );
    const reset = await settle(
      mockAuthService.requestPasswordReset({ identifier: "person@example.com" }),
    );
    expect(signup.status).toBe("verification_required");
    expect(reset.status).toBe("verification_required");
  });

  it("supports valid, invalid and expired OTP states", async () => {
    const valid = await settle(
      mockAuthService.verifyChallenge({ code: "123456", role: "CUSTOMER" }),
    );
    const invalid = await settle(
      mockAuthService.verifyChallenge({ code: "111111", role: "CUSTOMER" }),
    );
    const expired = await settle(
      mockAuthService.verifyChallenge({ code: "000000", role: "CUSTOMER" }),
    );
    expect(valid.ok).toBe(true);
    expect(invalid).toMatchObject({ ok: false, error: { code: "INVALID_CHALLENGE" } });
    expect(expired).toMatchObject({ ok: false, error: { code: "EXPIRED_CHALLENGE" } });
  });

  it("resends a challenge and completes a mock password reset", async () => {
    const resend = await settle(mockAuthService.resendChallenge("DELIVERY_PARTNER"));
    const reset = await settle(mockAuthService.resetPassword({ password: "NewExample123" }));
    expect(resend).toMatchObject({ ok: true, data: { expiresInSeconds: 30 } });
    expect(reset).toMatchObject({ ok: true, data: { completed: true } });
  });

  it("supports Google success and profile-incomplete scenarios", async () => {
    const incomplete = await settle(mockAuthService.signInWithGoogle());
    const complete = await settle(mockAuthService.signInWithGoogle("SUCCESS"));
    expect(incomplete).toMatchObject({
      status: "PROFILE_INCOMPLETE",
      provider: "GOOGLE",
      missingFields: ["phoneNumber", "deliveryAddress"],
    });
    expect(complete).toMatchObject({ status: "AUTHENTICATED", provider: "GOOGLE" });
  });

  it("supports Apple login without assuming a personal email", async () => {
    const result = await settle(mockAuthService.signInWithApple());
    expect(result).toMatchObject({
      status: "AUTHENTICATED",
      provider: "APPLE",
      user: { emailIsPrivate: true },
    });
  });

  it("creates phone OTP and deterministic rate-limited states", async () => {
    const sent = await settle(mockAuthService.signInWithPhone("+919876543210"));
    const limited = await settle(mockAuthService.signInWithPhone("+919876540000"));
    expect(sent.status).toBe("CODE_SENT");
    expect(limited.status).toBe("RATE_LIMITED");
  });

  it("supports passkey unavailable and success scenarios", async () => {
    const unavailable = await settle(mockAuthService.signInWithPasskey());
    const success = await settle(mockAuthService.signInWithPasskey("SUCCESS"));
    expect(unavailable.status).toBe("NOT_AVAILABLE");
    expect(success.status).toBe("AUTHENTICATED");
  });

  it("computes missing fields and progressive profile completion", async () => {
    const initial = await settle(mockAuthService.getProfileCompletion("GOOGLE"));
    const partial = await settle(
      mockAuthService.saveProfileProgress({
        role: "CUSTOMER",
        values: { phoneNumber: "+919876543210" },
      }),
    );
    const complete = await settle(
      mockAuthService.completeProfile({
        role: "CUSTOMER",
        values: {
          phoneNumber: "+919876543210",
          deliveryAddress: "12 Market Road, Bengaluru",
        },
      }),
    );
    expect(initial).toMatchObject({
      status: "REQUIRED_ACTION",
      missingRequiredFields: ["phoneNumber", "deliveryAddress"],
    });
    expect(partial).toMatchObject({
      status: "REQUIRED_ACTION",
      missingRequiredFields: ["deliveryAddress"],
    });
    expect(complete).toMatchObject({ status: "COMPLETE", missingRequiredFields: [] });
  });

  it("keeps provider account-linking states explicit", async () => {
    const result = await settle(mockAuthService.signInWithGoogle("ACCOUNT_LINK_REQUIRED"));
    expect(result).toMatchObject({ status: "ACCOUNT_LINK_REQUIRED", provider: "GOOGLE" });
  });
});

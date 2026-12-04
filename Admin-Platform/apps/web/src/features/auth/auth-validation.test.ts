import { describe, expect, it } from "vitest";
import {
  isValidIdentifier,
  validateLogin,
  validateOtp,
  validateProfileField,
  validateResetPassword,
  validateRoleSignup,
  validateSignup,
} from "@/features/auth/auth-validation";

describe("authentication form validation", () => {
  it("validates login identifiers and password length", () => {
    expect(validateLogin({ identifier: "not-an-email", password: "short" })).toEqual({
      identifier: "Enter a valid email or mobile number.",
      password: "Password must contain at least 8 characters.",
    });
    expect(validateLogin({ identifier: "hello@example.com", password: "long-enough" })).toEqual({});
    expect(isValidIdentifier("+91 98765 43210")).toBe(true);
  });

  it("validates signup requirements and password confirmation", () => {
    expect(
      validateSignup({
        name: "A",
        identifier: "hello@example.com",
        password: "long-enough",
        confirmPassword: "different",
        acceptedTerms: false,
      }),
    ).toMatchObject({
      name: "Enter your full name.",
      confirmPassword: "Passwords do not match.",
      acceptedTerms: "Accept the terms to continue.",
    });
  });

  it("requires a complete numeric OTP", () => {
    expect(validateOtp("12345")).toHaveProperty("code");
    expect(validateOtp("123456")).toEqual({});
  });

  it("validates new password strength and confirmation", () => {
    expect(
      validateResetPassword({ password: "lowercase", confirmPassword: "lowercase" }),
    ).toHaveProperty("password");
    expect(
      validateResetPassword({ password: "StrongPass1", confirmPassword: "StrongPass1" }),
    ).toEqual({});
  });

  it("validates progressive profile questions independently", () => {
    expect(validateProfileField("PHONE", "123")).toBe("Enter a valid mobile number.");
    expect(validateProfileField("ADDRESS", "12 Market Road, Bengaluru")).toBe("");
    expect(validateProfileField("CONSENT", false)).toBe("Consent is required to continue.");
  });

  it("validates merchant business type and worker invitations", () => {
    expect(
      validateRoleSignup({ role: "MERCHANT", businessName: "", businessType: "SHOP" }),
    ).toMatchObject({
      businessName: "Enter the business name.",
      businessType: "Choose Restaurant or Hotel.",
    });
    expect(
      validateRoleSignup({ role: "MERCHANT", businessName: "Spice Garden", businessType: "HOTEL" }),
    ).toEqual({});
    expect(validateRoleSignup({ role: "WORKER", invitationCode: "" })).toHaveProperty(
      "invitationCode",
    );
    expect(validateRoleSignup({ role: "WORKER", invitationCode: "TEAM-42" })).toEqual({});
  });
});

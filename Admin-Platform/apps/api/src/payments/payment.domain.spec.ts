import { ConflictException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { assertPaymentTransition, normalizedPaymentLabel } from "./payment.domain";

describe("payment domain", () => {
  it("allows the valid authorization and capture lifecycle", () => {
    expect(assertPaymentTransition("CREATED", "PENDING")).toBe("PENDING");
    expect(assertPaymentTransition("PENDING", "AUTHORIZED")).toBe("AUTHORIZED");
    expect(assertPaymentTransition("AUTHORIZED", "CAPTURED")).toBe("CAPTURED");
    expect(assertPaymentTransition("CAPTURED", "REFUNDED")).toBe("REFUNDED");
  });

  it("rejects invalid and terminal-state overwrites", () => {
    expect(() => assertPaymentTransition("CREATED", "CAPTURED")).toThrow(ConflictException);
    expect(() => assertPaymentTransition("FAILED", "CAPTURED")).toThrow(ConflictException);
    expect(() => assertPaymentTransition("REFUNDED", "PENDING")).toThrow(ConflictException);
  });

  it("normalizes safe customer-facing states", () => {
    expect(normalizedPaymentLabel("CAPTURED")).toBe("PAID");
    expect(normalizedPaymentLabel("FAILED")).toBe("PAYMENT_FAILED");
    expect(normalizedPaymentLabel("NOT_REQUIRED")).toBe("COD");
  });
});

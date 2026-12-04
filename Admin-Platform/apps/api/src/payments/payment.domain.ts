import { ConflictException } from "@nestjs/common";
import type { PaymentStatus } from "./payment.types";

const transitions: Record<PaymentStatus, readonly PaymentStatus[]> = {
  CREATED: ["PENDING", "FAILED", "CANCELLED"],
  PENDING: ["AUTHORIZED", "CAPTURED", "FAILED", "CANCELLED"],
  AUTHORIZED: ["CAPTURED", "FAILED", "CANCELLED"],
  CAPTURED: ["REFUNDED"],
  FAILED: [],
  CANCELLED: [],
  REFUNDED: [],
};

export function assertPaymentTransition(from: PaymentStatus, to: PaymentStatus) {
  if (from === to) return to;
  if (!transitions[from].includes(to)) {
    throw new ConflictException(`Payment cannot transition from ${from} to ${to}.`);
  }
  return to;
}

export function normalizedPaymentLabel(status: PaymentStatus | "NOT_REQUIRED") {
  if (status === "NOT_REQUIRED") return "COD";
  if (status === "CAPTURED") return "PAID";
  if (status === "FAILED") return "PAYMENT_FAILED";
  if (status === "CANCELLED") return "PAYMENT_CANCELLED";
  if (status === "REFUNDED") return "REFUNDED";
  return "PAYMENT_PENDING";
}

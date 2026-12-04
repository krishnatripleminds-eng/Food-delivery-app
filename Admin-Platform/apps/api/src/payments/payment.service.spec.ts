import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { PaymentService } from "./payment.service";

const input = {
  idempotencyKey: "payment-key-1",
  paymentMethod: "UPI" as const,
  amountMinor: 105600,
  currency: "inr",
};

function service(overrides?: { existingStatus?: "CREATED" | "PENDING" }) {
  const created = {
    id: "payment-1",
    orderId: "order-1",
    status: overrides?.existingStatus ?? "CREATED",
  };
  const repository = {
    createAttempt: vi.fn().mockResolvedValue(created),
    markPending: vi.fn().mockResolvedValue({ ...created, status: "PENDING" }),
    customerPayment: vi.fn(),
    processWebhook: vi.fn().mockResolvedValue({ duplicate: false }),
  };
  const provider = {
    configuration: vi.fn().mockReturnValue({
      provider: "LOCAL_TEST",
      onlinePaymentsAvailable: true,
      codAvailable: true,
    }),
    initiate: vi.fn().mockResolvedValue({
      provider: "LOCAL_TEST",
      providerReference: "local_payment-1",
      status: "PENDING",
    }),
    webhookPayload: vi.fn((value) => JSON.stringify(value)),
    verifyWebhook: vi.fn(),
  };
  return {
    repository,
    provider,
    paymentService: new PaymentService(repository as never, provider as never),
  };
}

describe("payment service", () => {
  it("validates initiation input before persistence", async () => {
    const context = service();
    await expect(
      context.paymentService.initiate("customer-1", "order-1", {
        ...input,
        amountMinor: -1,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(context.repository.createAttempt).not.toHaveBeenCalled();
  });

  it("creates one authoritative attempt and moves it to pending", async () => {
    const context = service();
    const result = await context.paymentService.initiate("customer-1", "order-1", input);
    expect(context.repository.createAttempt).toHaveBeenCalledWith(
      "customer-1",
      "order-1",
      "LOCAL_TEST",
      { ...input, currency: "INR" },
    );
    expect(context.provider.initiate).toHaveBeenCalledOnce();
    expect(context.repository.markPending).toHaveBeenCalledOnce();
    expect(result.status).toBe("PENDING");
  });

  it("returns an existing idempotent attempt without another provider call", async () => {
    const context = service({ existingStatus: "PENDING" });
    const result = await context.paymentService.initiate("customer-1", "order-1", input);
    expect(context.provider.initiate).not.toHaveBeenCalled();
    expect(result.status).toBe("PENDING");
  });

  it("verifies a webhook before repository mutation", async () => {
    const context = service();
    await context.paymentService.webhook("local_test", "signature", {
      eventId: "event-1",
      eventType: "payment.captured",
      providerReference: "local_payment-1",
      status: "CAPTURED",
      amountMinor: 105600,
      currency: "inr",
    });
    expect(context.provider.verifyWebhook).toHaveBeenCalledOnce();
    expect(context.repository.processWebhook).toHaveBeenCalledWith(
      "LOCAL_TEST",
      expect.objectContaining({ currency: "INR", status: "CAPTURED" }),
      expect.any(String),
    );
  });
});

import { createHmac } from "node:crypto";
import { ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import type { ProviderWebhookInput } from "./payment.types";
import { PaymentProviderService } from "./payment-provider.service";

function config(values: Record<string, unknown>) {
  return { get: (key: string) => values[key] };
}

const webhook: ProviderWebhookInput = {
  eventId: "event-1",
  eventType: "payment.captured",
  providerReference: "local_payment-1",
  status: "CAPTURED",
  amountMinor: 105600,
  currency: "INR",
};

describe("payment provider boundary", () => {
  it("keeps online payment unavailable without an approved adapter", async () => {
    const provider = new PaymentProviderService(
      config({ ENABLE_PAYMENT_PROVIDER: false }) as never,
    );
    expect(provider.configuration().onlinePaymentsAvailable).toBe(false);
    await expect(
      provider.initiate("payment-1", {
        idempotencyKey: "payment-key-1",
        paymentMethod: "UPI",
        amountMinor: 105600,
        currency: "INR",
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  it("verifies a signed local-test webhook and rejects a bad signature", () => {
    const secret = "local-test-webhook-secret";
    const provider = new PaymentProviderService(
      config({
        ENABLE_PAYMENT_PROVIDER: true,
        PAYMENT_PROVIDER: "LOCAL_TEST",
        PAYMENT_PROVIDER_SECRET_KEY: secret,
      }) as never,
    );
    const payload = provider.webhookPayload(webhook);
    const signature = createHmac("sha256", secret).update(payload).digest("hex");
    expect(() => provider.verifyWebhook("LOCAL_TEST", payload, signature)).not.toThrow();
    expect(() => provider.verifyWebhook("LOCAL_TEST", payload, "0".repeat(64))).toThrow(
      UnauthorizedException,
    );
  });
});

import { createHmac, timingSafeEqual } from "node:crypto";
import { Injectable, ServiceUnavailableException, UnauthorizedException } from "@nestjs/common";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { ConfigService } from "@nestjs/config";
import type { Environment } from "../config/environment";
import type { InitiatePaymentInput, ProviderWebhookInput } from "./payment.types";

@Injectable()
export class PaymentProviderService {
  private readonly environment: ConfigService<Environment, true>;

  constructor(config: ConfigService) {
    this.environment = config as unknown as ConfigService<Environment, true>;
  }

  configuration() {
    const provider = this.environment.get("PAYMENT_PROVIDER", { infer: true })?.toUpperCase();
    const enabled = this.environment.get("ENABLE_PAYMENT_PROVIDER", { infer: true });
    const secret = this.environment.get("PAYMENT_PROVIDER_SECRET_KEY", { infer: true });
    const configured = Boolean(enabled && provider === "LOCAL_TEST" && secret);
    const demoMode = Boolean(
      this.environment.get("NODE_ENV", { infer: true }) === "development" &&
        this.environment.get("ENABLE_DEMO_PAYMENTS", { infer: true }),
    );
    const onlinePaymentsAvailable = configured || demoMode;
    return {
      provider: onlinePaymentsAvailable ? "LOCAL_TEST" : "UNCONFIGURED",
      onlinePaymentsAvailable,
      codAvailable: true,
      demoMode,
    } as const;
  }

  async initiate(paymentId: string, input: InitiatePaymentInput) {
    const configuration = this.configuration();
    if (!configuration.onlinePaymentsAvailable) {
      throw new ServiceUnavailableException(
        "Online payment is not configured. Choose Cash on Delivery.",
      );
    }
    return {
      provider: configuration.provider,
      providerReference: `local_${paymentId}`,
      status: "PENDING" as const,
      idempotencyKey: input.idempotencyKey,
    };
  }

  verifyWebhook(provider: string, payload: string, signature: string | undefined) {
    const configuration = this.configuration();
    const secret = this.environment.get("PAYMENT_PROVIDER_SECRET_KEY", { infer: true });
    if (
      !configuration.onlinePaymentsAvailable ||
      provider.toUpperCase() !== configuration.provider ||
      !secret ||
      !signature
    ) {
      throw new UnauthorizedException("Payment webhook signature is invalid.");
    }
    const expected = createHmac("sha256", secret).update(payload).digest("hex");
    const supplied = signature.trim().toLowerCase();
    if (supplied.length !== expected.length) {
      throw new UnauthorizedException("Payment webhook signature is invalid.");
    }
    const valid = timingSafeEqual(Buffer.from(supplied), Buffer.from(expected));
    if (!valid) throw new UnauthorizedException("Payment webhook signature is invalid.");
  }

  webhookPayload(value: ProviderWebhookInput) {
    return JSON.stringify(value);
  }
}

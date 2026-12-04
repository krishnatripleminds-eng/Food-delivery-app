import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { z } from "zod";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { PaymentRepository } from "./payment.repository";
import type { InitiatePaymentInput, ProviderWebhookInput } from "./payment.types";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { PaymentProviderService } from "./payment-provider.service";

const initiationSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(200),
  paymentMethod: z.enum(["UPI", "CARD", "WALLET", "NET_BANKING"]),
  amountMinor: z.number().int().positive(),
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((value) => value.toUpperCase()),
});

const webhookSchema = z.object({
  eventId: z.string().trim().min(1).max(200),
  eventType: z.string().trim().min(1).max(120),
  providerReference: z.string().trim().min(1).max(240),
  status: z.enum(["AUTHORIZED", "CAPTURED", "FAILED", "CANCELLED", "REFUNDED"]),
  amountMinor: z.number().int().positive(),
  currency: z
    .string()
    .trim()
    .length(3)
    .transform((value) => value.toUpperCase()),
  failureCode: z.string().trim().max(120).optional(),
  failureMessage: z.string().trim().max(500).optional(),
});

@Injectable()
export class PaymentService {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly provider: PaymentProviderService,
  ) {}

  methods() {
    return this.provider.configuration();
  }

  async initiate(customerId: string, orderId: string, value: unknown) {
    const parsed = initiationSchema.safeParse(value);
    if (!parsed.success) {
      throw new BadRequestException(parsed.error.issues[0]?.message ?? "Payment data is invalid.");
    }
    const input = parsed.data as InitiatePaymentInput;
    const configuration = this.provider.configuration();
    if (!configuration.onlinePaymentsAvailable) {
      return this.provider.initiate("unavailable", input);
    }
    const created = await this.payments.createAttempt(
      customerId,
      orderId,
      configuration.provider,
      input,
    );
    if (created.status !== "CREATED") return created;
    const initiated = await this.provider.initiate(created.id, input);
    const pending = await this.payments.markPending(
      customerId,
      created.id,
      initiated.providerReference,
    );
    if (!pending) throw new NotFoundException("Payment not found.");
    if (configuration.demoMode) {
      const demoCapture = {
        eventId: `demo-capture-${created.id}`,
        eventType: "demo.payment.captured",
        providerReference: initiated.providerReference,
        status: "CAPTURED" as const,
        amountMinor: input.amountMinor,
        currency: input.currency,
      };
      const result = await this.payments.processWebhook(
        configuration.provider,
        demoCapture,
        this.provider.webhookPayload(demoCapture),
      );
      if (!result.payment) throw new NotFoundException("Demo payment could not be completed.");
      return result.payment;
    }
    return pending;
  }

  async customerPayment(customerId: string, orderId: string) {
    const payment = await this.payments.customerPayment(customerId, orderId);
    if (!payment) throw new NotFoundException("Payment not found.");
    return payment;
  }

  async webhook(provider: string, signature: string | undefined, value: unknown) {
    const parsed = webhookSchema.safeParse(value);
    if (!parsed.success) throw new BadRequestException("Payment webhook is malformed.");
    const input = parsed.data as ProviderWebhookInput;
    const rawPayload = this.provider.webhookPayload(input);
    this.provider.verifyWebhook(provider, rawPayload, signature);
    return this.payments.processWebhook(provider.toUpperCase(), input, rawPayload);
  }
}

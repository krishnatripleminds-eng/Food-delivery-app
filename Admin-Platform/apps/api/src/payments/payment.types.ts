export type PaymentStatus =
  | "CREATED"
  | "PENDING"
  | "AUTHORIZED"
  | "CAPTURED"
  | "FAILED"
  | "CANCELLED"
  | "REFUNDED";

export type OnlinePaymentMethod = "UPI" | "CARD" | "WALLET" | "NET_BANKING";

export interface InitiatePaymentInput {
  idempotencyKey: string;
  paymentMethod: OnlinePaymentMethod;
  amountMinor: number;
  currency: string;
}

export interface ProviderWebhookInput {
  eventId: string;
  eventType: string;
  providerReference: string;
  status: Exclude<PaymentStatus, "CREATED" | "PENDING">;
  amountMinor: number;
  currency: string;
  failureCode?: string;
  failureMessage?: string;
}

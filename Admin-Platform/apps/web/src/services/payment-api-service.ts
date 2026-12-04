import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";
import type { CustomerOrder } from "@/types/order";

const PAYMENT_IDEMPOTENCY_KEY = "food-delivery-payment-idempotency-v1";

export interface PaymentConfiguration {
  provider: "LOCAL_TEST" | "UNCONFIGURED";
  onlinePaymentsAvailable: boolean;
  codAvailable: boolean;
  demoMode?: boolean;
}

export interface CustomerPayment {
  id: string;
  orderId: string;
  provider: string;
  paymentMethod: string;
  amountMinor: number;
  currency: string;
  status: "CREATED" | "PENDING" | "AUTHORIZED" | "CAPTURED" | "FAILED" | "CANCELLED" | "REFUNDED";
  normalizedStatus:
    | "PAYMENT_PENDING"
    | "PAID"
    | "PAYMENT_FAILED"
    | "PAYMENT_CANCELLED"
    | "REFUNDED";
  retryable: boolean;
  failure: { code: string; message: string } | null;
}

export class PaymentApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit, authenticated = true): Promise<T> {
  const token = authenticated ? await firebaseAuthService.getIdToken() : null;
  if (authenticated && !token) throw new PaymentApiError("Sign in before managing payment.", 401);
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    ...init,
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.body === undefined ? {} : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new PaymentApiError(
      payload?.message ?? "Payment could not be completed.",
      response.status,
    );
  }
  return (await response.json()) as T;
}

function idempotencyKey() {
  const existing = globalThis.sessionStorage.getItem(PAYMENT_IDEMPOTENCY_KEY);
  if (existing) return existing;
  const next = globalThis.crypto.randomUUID();
  globalThis.sessionStorage.setItem(PAYMENT_IDEMPOTENCY_KEY, next);
  return next;
}

export const paymentApiService = {
  methods: () => request<PaymentConfiguration>("/payments/methods", undefined, false),
  async initiate(order: CustomerOrder) {
    if (order.paymentMethod === "COD")
      throw new PaymentApiError("COD needs no online payment.", 409);
    const payment = await request<CustomerPayment>(
      `/payments/orders/${encodeURIComponent(order.orderNumber)}/initiate`,
      {
        method: "POST",
        body: JSON.stringify({
          idempotencyKey: idempotencyKey(),
          paymentMethod: order.paymentMethod,
          amountMinor: order.totals.finalTotalMinor,
          currency: "INR",
        }),
      },
    );
    globalThis.sessionStorage.removeItem(PAYMENT_IDEMPOTENCY_KEY);
    return payment;
  },
  get: (orderId: string) =>
    request<CustomerPayment>(`/payments/orders/${encodeURIComponent(orderId)}`),
};

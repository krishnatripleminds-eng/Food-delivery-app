import { beforeEach, describe, expect, it, vi } from "vitest";
import type { CustomerOrder } from "@/types/order";

const { getIdToken } = vi.hoisted(() => ({
  getIdToken: vi.fn(),
}));

vi.mock("@/services/firebase-auth-service", () => ({
  firebaseAuthService: { getIdToken },
}));

import { type PaymentApiError, paymentApiService } from "@/services/payment-api-service";

const IDEMPOTENCY_STORAGE_KEY = "food-delivery-payment-idempotency-v1";
const GENERATED_KEY = "11111111-1111-4111-8111-111111111111";

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function onlineOrder(overrides: Partial<CustomerOrder> = {}) {
  return {
    orderNumber: "FD/ORDER 42",
    paymentMethod: "UPI",
    totals: { finalTotalMinor: 48_750 },
    ...overrides,
  } as CustomerOrder;
}

function paymentResponse() {
  return {
    id: "payment-1",
    orderId: "order-1",
    provider: "LOCAL_TEST",
    paymentMethod: "UPI",
    amountMinor: 48_750,
    currency: "INR",
    status: "PENDING",
    normalizedStatus: "PAYMENT_PENDING",
    retryable: false,
    failure: null,
  };
}

describe("paymentApiService", () => {
  const storage = new Map<string, string>();
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    storage.clear();
    getIdToken.mockReset();
    getIdToken.mockResolvedValue("customer-token");
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("sessionStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
      removeItem: (key: string) => storage.delete(key),
      clear: () => storage.clear(),
      key: (index: number) => [...storage.keys()][index] ?? null,
      get length() {
        return storage.size;
      },
    } satisfies Storage);
    vi.stubGlobal("crypto", { randomUUID: vi.fn(() => GENERATED_KEY) });
  });

  it("loads provider configuration without requesting a customer token", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        provider: "UNCONFIGURED",
        onlinePaymentsAvailable: false,
        codAvailable: true,
      }),
    );

    await expect(paymentApiService.methods()).resolves.toMatchObject({
      provider: "UNCONFIGURED",
      onlinePaymentsAvailable: false,
      codAvailable: true,
    });
    expect(getIdToken).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/payments\/methods$/),
      expect.objectContaining({ headers: {} }),
    );
  });

  it("requires authentication before initiating online payment", async () => {
    getIdToken.mockResolvedValueOnce(null);

    await expect(paymentApiService.initiate(onlineOrder())).rejects.toEqual(
      expect.objectContaining<Partial<PaymentApiError>>({ status: 401 }),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not create a payment for COD orders", async () => {
    await expect(paymentApiService.initiate(onlineOrder({ paymentMethod: "COD" }))).rejects.toEqual(
      expect.objectContaining<Partial<PaymentApiError>>({ status: 409 }),
    );
    expect(getIdToken).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("posts the authoritative order reference and an idempotency key", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(paymentResponse()));

    await paymentApiService.initiate(onlineOrder());

    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toEqual(expect.stringMatching(/\/payments\/orders\/FD%2FORDER%2042\/initiate$/));
    expect(init).toMatchObject({
      method: "POST",
      headers: {
        Authorization: "Bearer customer-token",
        "Content-Type": "application/json",
      },
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      idempotencyKey: GENERATED_KEY,
      paymentMethod: "UPI",
      amountMinor: 48_750,
      currency: "INR",
    });
  });

  it("stores a generated key before the network request", async () => {
    fetchMock.mockImplementationOnce(async () => {
      expect(storage.get(IDEMPOTENCY_STORAGE_KEY)).toBe(GENERATED_KEY);
      return jsonResponse(paymentResponse());
    });

    await paymentApiService.initiate(onlineOrder());
  });

  it("retains the idempotency key when initiation fails", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: "Provider unavailable." }, 503));

    await expect(paymentApiService.initiate(onlineOrder())).rejects.toEqual(
      expect.objectContaining<Partial<PaymentApiError>>({
        message: "Provider unavailable.",
        status: 503,
      }),
    );
    expect(storage.get(IDEMPOTENCY_STORAGE_KEY)).toBe(GENERATED_KEY);
  });

  it("reuses the retained key on retry", async () => {
    storage.set(IDEMPOTENCY_STORAGE_KEY, "retained-retry-key");
    fetchMock.mockResolvedValueOnce(jsonResponse(paymentResponse()));

    await paymentApiService.initiate(onlineOrder());

    const [, init] = fetchMock.mock.calls[0] ?? [];
    expect(JSON.parse(String(init?.body)).idempotencyKey).toBe("retained-retry-key");
  });

  it("clears the idempotency key only after successful initiation", async () => {
    storage.set(IDEMPOTENCY_STORAGE_KEY, "successful-key");
    fetchMock.mockResolvedValueOnce(jsonResponse(paymentResponse()));

    await paymentApiService.initiate(onlineOrder());

    expect(storage.has(IDEMPOTENCY_STORAGE_KEY)).toBe(false);
  });

  it("preserves API error messages and status codes", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ message: "Amount does not match order." }, 409));

    await expect(paymentApiService.get("FD-100")).rejects.toEqual(
      expect.objectContaining<Partial<PaymentApiError>>({
        message: "Amount does not match order.",
        status: 409,
      }),
    );
  });

  it("uses a safe fallback when an API error is not JSON", async () => {
    fetchMock.mockResolvedValueOnce(new Response("upstream failure", { status: 502 }));

    await expect(paymentApiService.get("FD-101")).rejects.toEqual(
      expect.objectContaining<Partial<PaymentApiError>>({
        message: "Payment could not be completed.",
        status: 502,
      }),
    );
  });

  it("encodes order ids and authorizes payment lookups", async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(paymentResponse()));

    await paymentApiService.get("FD/ORDER 42");

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/payments\/orders\/FD%2FORDER%2042$/),
      expect.objectContaining({
        headers: { Authorization: "Bearer customer-token" },
      }),
    );
  });
});

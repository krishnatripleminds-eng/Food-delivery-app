import { apiConfig } from "@/config/api-config";
import { firebaseAuthService } from "@/services/firebase-auth-service";
import type { CartState } from "@/types/cart";
import type { CheckoutState, OrderConfirmation } from "@/types/checkout";
import type { CustomerOrder, DeliveryLocation } from "@/types/order";

const IDEMPOTENCY_STORAGE_KEY = "food-delivery-order-idempotency-v1";

export class CustomerOrderApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function fetchWithNetworkRetry(url: string, init?: RequestInit) {
  const attempts = 3;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await fetch(url, init);
    } catch (error) {
      if (attempt === attempts - 1) throw error;
      await new Promise<void>((resolve) => {
        globalThis.setTimeout(resolve, 250 * 2 ** attempt);
      });
    }
  }
  throw new Error("The order service could not be reached.");
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = await firebaseAuthService.getIdToken();
  if (!token) throw new CustomerOrderApiError("Sign in before placing or viewing orders.", 401);
  let response: Response;
  try {
    response = await fetchWithNetworkRetry(`${apiConfig.baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(init?.body === undefined ? {} : { "Content-Type": "application/json" }),
        ...init?.headers,
      },
    });
  } catch {
    throw new CustomerOrderApiError("We could not reach the order service.", 503);
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new CustomerOrderApiError(
      payload?.message ?? "The order service could not complete this request.",
      response.status,
    );
  }
  return (await response.json()) as T;
}

function idempotencyKey() {
  const existing = globalThis.sessionStorage.getItem(IDEMPOTENCY_STORAGE_KEY);
  if (existing) return existing;
  const next = globalThis.crypto.randomUUID();
  globalThis.sessionStorage.setItem(IDEMPOTENCY_STORAGE_KEY, next);
  return next;
}

function placementInput(cart: CartState, checkout: CheckoutState) {
  if (!cart.merchantId || !checkout.selectedAddressId || !checkout.paymentMethod) {
    throw new CustomerOrderApiError("Complete the restaurant, address, and payment sections.", 400);
  }
  const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  if (!uuidPattern.test(checkout.selectedAddressId)) {
    throw new CustomerOrderApiError("Select a saved delivery address before placing the order.", 400);
  }
  if (cart.items.some((item) => !uuidPattern.test(item.menuItemId))) {
    throw new CustomerOrderApiError("Refresh your cart before placing the order.", 400);
  }
  return {
    idempotencyKey: idempotencyKey(),
    restaurantId: cart.merchantId,
    deliveryAddressId: checkout.selectedAddressId,
    items: cart.items.map((item) => ({
      menuItemId: item.menuItemId,
      quantity: item.quantity,
      selections: Object.values(
        item.selectedCustomizations.reduce<
          Record<string, { groupId: string; optionIds: string[] }>
        >((groups, customization) => {
          const group = groups[customization.groupId] ?? {
            groupId: customization.groupId,
            optionIds: [],
          };
          group.optionIds.push(customization.optionId);
          groups[customization.groupId] = group;
          return groups;
        }, {}),
      ),
    })),
    couponCode: cart.coupon?.code ?? null,
    deliveryInstructions: checkout.deliveryInstructions,
    paymentMethod: checkout.paymentMethod,
  };
}

export function orderConfirmation(order: CustomerOrder): OrderConfirmation {
  return {
    orderNumber: order.orderNumber,
    placedAt: order.placedAt,
    merchant: {
      id: order.merchant.id,
      name: order.merchant.name,
      businessType: order.merchant.businessType,
    },
    items: order.items,
    totalMinor: order.totals.finalTotalMinor,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentState,
    estimatedDeliveryTime: order.estimatedDeliveryTime,
    deliveryAddress: order.deliveryAddress,
    status: "PLACED",
    totals: order.totals,
  };
}

export const customerOrderApiService = {
  async place(cart: CartState, checkout: CheckoutState) {
    return request<CustomerOrder>("/orders", {
      method: "POST",
      body: JSON.stringify(placementInput(cart, checkout)),
    });
  },
  completePlacement: () => globalThis.sessionStorage.removeItem(IDEMPOTENCY_STORAGE_KEY),
  list: () => request<CustomerOrder[]>("/orders"),
  get: (orderId: string) => request<CustomerOrder>(`/orders/${encodeURIComponent(orderId)}`),
  location: (orderId: string) =>
    request<DeliveryLocation>(`/orders/${encodeURIComponent(orderId)}/delivery-location`),
  cancel: (orderId: string, reason: string) =>
    request<CustomerOrder>(`/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),
};

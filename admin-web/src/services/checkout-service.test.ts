import { describe, expect, it } from "vitest";
import { mockLandingDiscoveryData } from "@/data/mock/discovery";
import { mockMerchantMenus } from "@/data/mock/merchant-details";
import {
  addCartItem,
  applyCartCoupon,
  calculateCartTotals,
  createCartItem,
  emptyCart,
  validateCart,
} from "@/services/cart-service";
import {
  addCheckoutAddress,
  checkoutProfileCompletionHref,
  createCheckoutSubmissionGuard,
  removeCheckoutAddress,
  selectCheckoutAddress,
  updateCheckoutAddress,
  validateDeliveryAddress,
} from "@/services/checkout-service";
import {
  initialCheckoutState,
  mockCheckoutService,
  paymentMethodsForTotal,
  validateMockCheckout,
} from "@/services/mock-checkout-service";
import type { CartState } from "@/types/cart";
import type { CheckoutState, CheckoutValidationContext, DeliveryAddress } from "@/types/checkout";

function required<T>(value: T | undefined, label: string): T {
  if (!value) throw new Error(`Missing test fixture: ${label}`);
  return value;
}

const restaurant = required(
  mockLandingDiscoveryData.merchants.find((merchant) => merchant.id === "merchant-stone-oven"),
  "restaurant",
);
const hotel = required(
  mockLandingDiscoveryData.merchants.find((merchant) => merchant.id === "merchant-regency"),
  "hotel",
);
const restaurantMenu = required(mockMerchantMenus[restaurant.id], "restaurant menu");
const hotelMenu = required(mockMerchantMenus[hotel.id], "hotel menu");

function cartFor(kind: "RESTAURANT" | "HOTEL" = "RESTAURANT"): CartState {
  const merchant = kind === "HOTEL" ? hotel : restaurant;
  const menu = kind === "HOTEL" ? hotelMenu : restaurantMenu;
  const item = required(
    menu.items.find((candidate) => !candidate.customizationGroups.some((group) => group.required)),
    `${kind} item`,
  );
  return addCartItem(emptyCart, createCartItem(item, merchant, 1, {})).cart;
}

function stateFor(method: CheckoutState["paymentMethod"] = "COD"): CheckoutState {
  return {
    ...structuredClone(initialCheckoutState),
    paymentMethod: method,
    paymentDetails: {
      acknowledgedProviderHandoff: method === "UPI" || method === "CARD",
      walletProvider: method === "WALLET" ? "demo-wallet-a" : "",
      bankId: method === "NET_BANKING" ? "demo-bank-a" : "",
    },
  };
}

function contextFor(cart = cartFor()): CheckoutValidationContext {
  const totals = calculateCartTotals(cart);
  return {
    cart,
    totals,
    cartValid: true,
    paymentMethods: paymentMethodsForTotal(totals.finalTotalMinor),
  };
}

function ready(method: CheckoutState["paymentMethod"] = "COD", cart = cartFor()) {
  const context = contextFor(cart);
  return {
    context,
    state: { ...stateFor(method), pricingSnapshotMinor: context.totals.finalTotalMinor },
  };
}

const extraAddress: DeliveryAddress = {
  id: "address-test",
  label: "OTHER",
  recipientName: "Test Customer",
  phone: "+91 9123456789",
  addressLine1: "10 Demo Road",
  addressLine2: "Near the park",
  city: "Bengaluru",
  state: "Karnataka",
  postalCode: "560001",
  deliveryInstructions: "Ring the bell",
  isDefault: false,
};

describe("checkout entry and validation", () => {
  it("loads with a valid cart", () => {
    const cart = cartFor();
    expect(validateCart(cart, restaurant, restaurantMenu.items).valid).toBe(true);
  });

  it("marks an empty cart invalid", () => {
    const result = validateMockCheckout(stateFor(), {
      ...contextFor(),
      cart: emptyCart,
      totals: calculateCartTotals(emptyCart),
      cartValid: false,
    });
    expect(result.issues.some((issue) => issue.code === "CART_INVALID")).toBe(true);
  });

  it("marks unavailable cart data invalid", () => {
    const result = validateCart(cartFor(), restaurant, []);
    expect(result.valid).toBe(false);
  });

  it("requires a selected address", () => {
    const { state, context } = ready();
    const result = validateMockCheckout({ ...state, selectedAddressId: null }, context);
    expect(result.issues.some((issue) => issue.code === "ADDRESS_REQUIRED")).toBe(true);
  });

  it("validates required address fields and India PIN format", () => {
    expect(
      validateDeliveryAddress({ ...extraAddress, recipientName: "", postalCode: "12" }),
    ).toEqual(
      expect.arrayContaining(["Enter the recipient name.", "Enter a valid 6-digit PIN code."]),
    );
  });

  it("validates the contact number", () => {
    const { state, context } = ready();
    const result = validateMockCheckout({ ...state, contactPhone: "123" }, context);
    expect(result.issues.some((issue) => issue.code === "CONTACT_REQUIRED")).toBe(true);
  });

  it("limits delivery instructions to 250 characters", () => {
    const { state, context } = ready();
    const result = validateMockCheckout(
      { ...state, deliveryInstructions: "x".repeat(251) },
      context,
    );
    expect(result.issues.some((issue) => issue.code === "INSTRUCTIONS_TOO_LONG")).toBe(true);
  });

  it("keeps compact order item data in the cart contract", () => {
    const item = required(cartFor().items[0], "cart item");
    expect(item).toMatchObject({
      name: expect.any(String),
      quantity: 1,
      lineTotalMinor: expect.any(Number),
    });
  });

  it("keeps checkout total consistent with centralized cart pricing", () => {
    const { state, context } = ready();
    expect(state.pricingSnapshotMinor).toBe(context.totals.finalTotalMinor);
    expect(validateMockCheckout(state, context).valid).toBe(true);
  });

  it("retains an applied coupon in checkout pricing", () => {
    const cart = applyCartCoupon(cartFor(), {
      code: "SAVE20",
      label: "20% off",
      discountType: "PERCENT",
      value: 2000,
    });
    expect(contextFor(cart).totals.discountMinor).toBeGreaterThan(0);
    expect(cart.coupon?.code).toBe("SAVE20");
  });

  it("blocks changed prices", () => {
    const { state, context } = ready();
    const result = validateMockCheckout({ ...state, pricingSnapshotMinor: 1 }, context);
    expect(result.issues.some((issue) => issue.code === "PRICE_CHANGED")).toBe(true);
  });
});

describe("address local-state architecture", () => {
  it("selects an address and copies its contact", () => {
    const next = selectCheckoutAddress(initialCheckoutState, "address-work-demo");
    expect(next.selectedAddressId).toBe("address-work-demo");
    expect(next.contactPhone).toBe(next.addresses[1]?.phone);
  });

  it("adds and selects an address", () => {
    const next = addCheckoutAddress(initialCheckoutState, extraAddress);
    expect(next.addresses).toContainEqual(extraAddress);
    expect(next.selectedAddressId).toBe(extraAddress.id);
  });

  it("edits an address", () => {
    const state = addCheckoutAddress(initialCheckoutState, extraAddress);
    const next = updateCheckoutAddress(state, { ...extraAddress, city: "Mysuru" });
    expect(next.addresses.find((address) => address.id === extraAddress.id)?.city).toBe("Mysuru");
  });

  it("removes an address and recovers selection", () => {
    const next = removeCheckoutAddress(initialCheckoutState, "address-home-demo");
    expect(next.selectedAddressId).toBe("address-work-demo");
  });

  it("keeps only one default address", () => {
    const next = addCheckoutAddress(initialCheckoutState, { ...extraAddress, isDefault: true });
    expect(next.addresses.filter((address) => address.isDefault)).toHaveLength(1);
  });
});

describe("typed payment selection", () => {
  it.each(["UPI", "CARD", "WALLET", "NET_BANKING", "COD"] as const)(
    "supports %s selection",
    (method) => {
      const { state, context } = ready(method);
      expect(validateMockCheckout(state, context).valid).toBe(true);
    },
  );

  it("requires a payment method", () => {
    const { state, context } = ready(null);
    expect(
      validateMockCheckout(state, context).issues.some(
        (issue) => issue.code === "PAYMENT_REQUIRED",
      ),
    ).toBe(true);
  });

  it("requires method-specific provider handoff details", () => {
    const { state, context } = ready("WALLET");
    const result = validateMockCheckout(
      { ...state, paymentDetails: { ...state.paymentDetails, walletProvider: "" } },
      context,
    );
    expect(result.issues.some((issue) => issue.code === "PAYMENT_DETAILS_REQUIRED")).toBe(true);
  });

  it("makes COD ineligible above the typed demo threshold", () => {
    const cod = required(
      paymentMethodsForTotal(200001).find((method) => method.id === "COD"),
      "COD",
    );
    expect(cod.available).toBe(false);
  });
});

describe("checkout boundaries and recovery", () => {
  it("prevents duplicate submission acquisition", () => {
    const guard = createCheckoutSubmissionGuard();
    expect(guard.tryAcquire()).toBe(true);
    expect(guard.tryAcquire()).toBe(false);
    guard.release();
    expect(guard.tryAcquire()).toBe(true);
  });

  it("exposes an asynchronous loading boundary", async () => {
    const promise = mockCheckoutService.getCheckoutState();
    expect(promise).toBeInstanceOf(Promise);
    expect((await promise).status).toBe("EDITING");
  });

  it("creates the progressive-profile redirect", () => {
    expect(checkoutProfileCompletionHref()).toContain("/complete-profile");
    expect(checkoutProfileCompletionHref()).toContain("field=phone");
  });

  it("preserves an explicit profile return path", () => {
    expect(checkoutProfileCompletionHref("/checkout")).toContain("returnTo=%2Fcheckout");
  });

  it("serializes the checkout state for mobile and session restoration", () => {
    const restored = JSON.parse(JSON.stringify(stateFor())) as CheckoutState;
    expect(restored).toEqual(stateFor());
  });
});

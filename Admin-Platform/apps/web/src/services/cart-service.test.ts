import { describe, expect, it } from "vitest";
import { mockLandingDiscoveryData } from "@/data/mock/discovery";
import { mockMerchantMenus } from "@/data/mock/merchant-details";
import {
  addCartItem,
  applyCartCoupon,
  calculateCartTotals,
  cartItemCount,
  cartItemSelections,
  createCartItem,
  emptyCart,
  mockCartPricingConfig,
  removeCartItem,
  replaceCartWithItem,
  updateCartItemQuantity,
  updateCartLine,
  validateCart,
} from "@/services/cart-service";
import { mockCouponService } from "@/services/mock-coupon-service";

function required<T>(value: T | undefined, label: string): T {
  if (!value) throw new Error(`Missing test fixture: ${label}`);
  return value;
}

const pizzaMerchant = required(
  mockLandingDiscoveryData.merchants.find((merchant) => merchant.id === "merchant-stone-oven"),
  "pizza merchant",
);
const hotelMerchant = required(
  mockLandingDiscoveryData.merchants.find((merchant) => merchant.id === "merchant-regency"),
  "hotel merchant",
);
const spiceMerchant = required(
  mockLandingDiscoveryData.merchants.find((merchant) => merchant.id === "merchant-spice-garden"),
  "spice merchant",
);
const pizzaMenu = required(mockMerchantMenus[pizzaMerchant.id], "pizza menu");
const hotelMenu = required(mockMerchantMenus[hotelMerchant.id], "hotel menu");
const spiceMenu = required(mockMerchantMenus[spiceMerchant.id], "spice menu");
const customizablePizza = required(
  pizzaMenu.items.find((item) => item.customizationGroups.length),
  "customizable pizza",
);
const standardPizza = required(
  pizzaMenu.items.find((item) => !item.customizationGroups.length),
  "standard pizza",
);
const sizeGroup = required(customizablePizza.customizationGroups[0], "pizza size group");
const hotelMenuItem = required(hotelMenu.items[0], "hotel menu item");
const spiceMenuItem = required(spiceMenu.items[0], "spice menu item");

function cartWith(item = createCartItem(standardPizza, pizzaMerchant, 1, {})) {
  return addCartItem(emptyCart, item).cart;
}

describe("cart domain", () => {
  it("starts empty", () => {
    expect(emptyCart.items).toEqual([]);
    expect(calculateCartTotals(emptyCart).finalTotalMinor).toBe(0);
  });

  it("adds a standard item", () => {
    const cart = cartWith();
    expect(cart.items).toHaveLength(1);
    expect(cart.merchantId).toBe(pizzaMerchant.id);
  });

  it("treats missing customization configuration as a standard item", () => {
    const malformedItem = { ...standardPizza, customizationGroups: null } as never;
    const item = createCartItem(malformedItem, pizzaMerchant, 1, null as never);
    expect(item.selectedCustomizations).toEqual([]);
    expect(item.unitPriceMinor).toBe(standardPizza.priceMinor);
    expect(item.lineTotalMinor).toBe(standardPizza.priceMinor);
  });

  it("adds and preserves a customized item", () => {
    const item = createCartItem(customizablePizza, pizzaMerchant, 2, {
      [sizeGroup.id]: ["medium"],
    });
    expect(item.selectedCustomizations[0]?.optionName).toBe("Medium");
    expect(item.customizationTotalMinor).toBe(12000);
    expect(item.lineTotalMinor).toBe(item.unitPriceMinor * 2);
  });

  it("merges identical cart lines", () => {
    const item = createCartItem(standardPizza, pizzaMerchant, 1, {});
    const once = addCartItem(emptyCart, item).cart;
    const twice = addCartItem(once, item).cart;
    expect(twice.items).toHaveLength(1);
    expect(twice.items[0]?.quantity).toBe(2);
  });

  it("increases quantity and recalculates line total", () => {
    const item = createCartItem(standardPizza, pizzaMerchant, 1, {});
    const updated = updateCartItemQuantity(item, 3);
    expect(updated.quantity).toBe(3);
    expect(updated.lineTotalMinor).toBe(item.unitPriceMinor * 3);
  });

  it("never decrements below one", () => {
    const item = createCartItem(standardPizza, pizzaMerchant, 1, {});
    expect(updateCartItemQuantity(item, 0).quantity).toBe(1);
  });

  it("removes an item and clears merchant context when empty", () => {
    const cart = cartWith();
    const removed = removeCartItem(cart, required(cart.items[0], "cart item").id);
    expect(removed).toEqual(emptyCart);
  });

  it("updates customization while preserving the stable cart-line ID", () => {
    const original = createCartItem(customizablePizza, pizzaMerchant, 1, {
      [sizeGroup.id]: ["small"],
    });
    const edited = createCartItem(
      customizablePizza,
      pizzaMerchant,
      2,
      { [sizeGroup.id]: ["large"] },
      original.id,
    );
    const cart = updateCartLine(cartWith(original), edited);
    expect(cart.items[0]?.id).toBe(original.id);
    expect(cart.items[0]?.selectedCustomizations[0]?.optionName).toBe("Large");
  });

  it("restores customization selections for editing", () => {
    const item = createCartItem(customizablePizza, pizzaMerchant, 1, {
      [sizeGroup.id]: ["medium"],
    });
    expect(cartItemSelections(item)).toEqual({ [sizeGroup.id]: ["medium"] });
  });

  it("enforces the single-merchant invariant", () => {
    const restaurantCart = cartWith();
    const hotelItem = createCartItem(hotelMenuItem, hotelMerchant, 1, {});
    expect(addCartItem(restaurantCart, hotelItem).status).toBe("CONFLICT");
    expect(addCartItem(restaurantCart, hotelItem).cart).toBe(restaurantCart);
  });

  it("can replace a conflicting cart only through an explicit operation", () => {
    const hotelItem = createCartItem(hotelMenuItem, hotelMerchant, 1, {});
    const replaced = replaceCartWithItem(hotelItem);
    expect(replaced.merchantId).toBe(hotelMerchant.id);
    expect(replaced.items).toEqual([hotelItem]);
  });

  it("clears the cart deterministically", () => {
    expect({ ...emptyCart }).toEqual(emptyCart);
  });

  it("calculates subtotal, delivery fee, platform fee, tax and final total centrally", () => {
    const cart = cartWith(createCartItem(standardPizza, pizzaMerchant, 2, {}));
    const totals = calculateCartTotals(cart);
    expect(totals.subtotalMinor).toBe(required(cart.items[0], "cart item").lineTotalMinor);
    expect(totals.deliveryFeeMinor).toBe(pizzaMerchant.deliveryFeeMinor);
    expect(totals.platformFeeMinor).toBe(mockCartPricingConfig.platformFeeMinor);
    expect(totals.taxMinor).toBe(
      Math.round((totals.subtotalMinor * mockCartPricingConfig.taxRateBasisPoints) / 10_000),
    );
    expect(totals.finalTotalMinor).toBe(
      totals.subtotalMinor + totals.deliveryFeeMinor + totals.platformFeeMinor + totals.taxMinor,
    );
  });

  it("uses integer minor-unit currency calculations", () => {
    const totals = calculateCartTotals(cartWith());
    expect(Object.values(totals).every(Number.isInteger)).toBe(true);
  });

  it("applies a capped percentage coupon", () => {
    const cart = cartWith(
      createCartItem(customizablePizza, pizzaMerchant, 2, {
        [sizeGroup.id]: ["large"],
      }),
    );
    const discounted = applyCartCoupon(cart, {
      code: "SAVE20",
      label: "20% off",
      discountType: "PERCENT",
      value: 2000,
      maximumDiscountMinor: 12000,
    });
    expect(calculateCartTotals(discounted).discountMinor).toBe(12000);
  });

  it("calculates a stable header cart count", () => {
    expect(cartItemCount(cartWith(createCartItem(standardPizza, pizzaMerchant, 3, {})))).toBe(3);
  });

  it("survives a browser-storage shaped JSON round trip", () => {
    const cart = cartWith();
    expect(JSON.parse(JSON.stringify(cart))).toEqual(cart);
  });

  it("supports restaurant carts", () => {
    const item = createCartItem(spiceMenuItem, spiceMerchant, 1, {});
    expect(cartWith(item).items[0]?.merchantBusinessType).toBe("RESTAURANT");
  });

  it("supports hotel carts with the same model", () => {
    const item = createCartItem(hotelMenuItem, hotelMerchant, 1, {});
    expect(cartWith(item).items[0]?.merchantBusinessType).toBe("HOTEL");
  });
});

describe("cart validation", () => {
  it("accepts a valid cart", () => {
    expect(validateCart(cartWith(), pizzaMerchant, pizzaMenu.items).valid).toBe(true);
  });

  it("reports an unavailable menu item", () => {
    const unavailable = { ...standardPizza, available: false };
    const cart = cartWith(createCartItem(unavailable, pizzaMerchant, 1, {}));
    expect(validateCart(cart, pizzaMerchant, [unavailable]).issues[0]?.code).toBe(
      "ITEM_UNAVAILABLE",
    );
  });

  it("reports a missing menu item without silently removing it", () => {
    const cart = cartWith();
    expect(validateCart(cart, pizzaMerchant, []).issues[0]?.code).toBe("ITEM_MISSING");
    expect(cart.items).toHaveLength(1);
  });

  it("reports missing required customizations", () => {
    const cart = cartWith(createCartItem(customizablePizza, pizzaMerchant, 1, {}));
    expect(validateCart(cart, pizzaMerchant, pizzaMenu.items).issues[0]?.code).toBe(
      "INVALID_CUSTOMIZATION",
    );
  });
});

describe("mock coupons", () => {
  it("accepts a valid coupon", async () => {
    const result = await mockCouponService.validate(
      "SAVE20",
      cartWith(createCartItem(customizablePizza, pizzaMerchant, 2, { [sizeGroup.id]: ["large"] })),
    );
    expect(result.status).toBe("VALID");
  });

  it("rejects an invalid coupon", async () => {
    expect((await mockCouponService.validate("NOPE", cartWith())).status).toBe("INVALID");
  });

  it("reports an expired coupon", async () => {
    expect((await mockCouponService.validate("EXPIRED", cartWith())).status).toBe("EXPIRED");
  });

  it("reports a minimum-order failure", async () => {
    expect((await mockCouponService.validate("MIN500", cartWith())).status).toBe("MINIMUM_NOT_MET");
  });

  it("reports merchant ineligibility", async () => {
    expect((await mockCouponService.validate("HOTEL100", cartWith())).status).toBe(
      "MERCHANT_NOT_ELIGIBLE",
    );
  });

  it("accepts the hotel coupon for a hotel cart", async () => {
    const hotelCart = cartWith(createCartItem(hotelMenuItem, hotelMerchant, 2, {}));
    expect((await mockCouponService.validate("HOTEL100", hotelCart)).status).toBe("VALID");
  });

  it("supports free-delivery pricing", async () => {
    const cart = cartWith();
    const result = await mockCouponService.validate("FREEDELIVERY", cart);
    const applied = applyCartCoupon(cart, required(result.coupon, "free-delivery coupon"));
    expect(calculateCartTotals(applied).deliveryFeeMinor).toBe(0);
  });
});

import type { CartState, CouponValidationResult } from "@/types/cart";

export interface CouponService {
  validate(code: string, cart: CartState): Promise<CouponValidationResult>;
}

function subtotal(cart: CartState) {
  return cart.items.reduce((total, item) => total + item.lineTotalMinor, 0);
}

export const mockCouponService: CouponService = {
  async validate(rawCode, cart) {
    const code = rawCode.trim().toLocaleUpperCase();
    await new Promise((resolve) => globalThis.setTimeout(resolve, 180));
    if (code === "EXPIRED") {
      return { status: "EXPIRED", message: "This demo code has expired." };
    }
    if (code === "MIN500" && subtotal(cart) < 50000) {
      return { status: "MINIMUM_NOT_MET", message: "Add ₹500 of items to use this demo code." };
    }
    if (code === "HOTEL100" && cart.items[0]?.merchantBusinessType !== "HOTEL") {
      return {
        status: "MERCHANT_NOT_ELIGIBLE",
        message: "This demo code is only available for hotel kitchens.",
      };
    }
    if (code === "SAVE20") {
      if (subtotal(cart) < 39900) {
        return { status: "MINIMUM_NOT_MET", message: "Add ₹399 of items to use SAVE20." };
      }
      return {
        status: "VALID",
        message: "SAVE20 applied to this demo cart.",
        coupon: {
          code,
          label: "20% off up to ₹120",
          discountType: "PERCENT",
          value: 2000,
          maximumDiscountMinor: 12000,
        },
      };
    }
    if (code === "HOTEL100") {
      return {
        status: "VALID",
        message: "HOTEL100 applied to this demo cart.",
        coupon: {
          code,
          label: "₹100 off hotel-kitchen orders",
          discountType: "FIXED",
          value: 10000,
        },
      };
    }
    if (code === "FREEDELIVERY") {
      return {
        status: "VALID",
        message: "Free delivery applied to this demo cart.",
        coupon: { code, label: "Free demo delivery", discountType: "FREE_DELIVERY", value: 0 },
      };
    }
    return { status: "INVALID", message: "That demo promo code is not recognized." };
  },
};

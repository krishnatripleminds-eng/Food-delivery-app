import { z } from "zod";

export const healthResponseSchema = z.object({
  status: z.literal("ok"),
  service: z.string(),
  timestamp: z.iso.datetime(),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;

export const orderPricingConfig = {
  platformFeeMinor: 2000,
  taxRateBasisPoints: 500,
} as const;

export type OrderCouponCode = "SAVE20" | "HOTEL100" | "FREEDELIVERY";

export interface OrderPricingInput {
  lineTotalsMinor: number[];
  deliveryFeeMinor: number;
  couponCode?: string | null;
  restaurantBusinessType?: "RESTAURANT" | "HOTEL";
}

export interface AuthoritativeOrderTotals {
  subtotalMinor: number;
  discountMinor: number;
  deliveryFeeMinor: number;
  platformFeeMinor: number;
  taxMinor: number;
  finalTotalMinor: number;
}

export function calculateAuthoritativeOrderTotals(
  input: OrderPricingInput,
): AuthoritativeOrderTotals {
  const subtotalMinor = input.lineTotalsMinor.reduce((total, value) => total + value, 0);
  const coupon = input.couponCode?.trim().toUpperCase() ?? null;
  let discountMinor = 0;
  let deliveryFeeMinor = input.deliveryFeeMinor;
  if (coupon === "SAVE20") {
    discountMinor = Math.min(12000, Math.round((subtotalMinor * 2000) / 10_000));
  } else if (coupon === "HOTEL100" && input.restaurantBusinessType === "HOTEL") {
    discountMinor = Math.min(10000, subtotalMinor);
  } else if (coupon === "FREEDELIVERY") {
    deliveryFeeMinor = 0;
  }
  const platformFeeMinor = subtotalMinor ? orderPricingConfig.platformFeeMinor : 0;
  const taxableMinor = Math.max(0, subtotalMinor - discountMinor);
  const taxMinor = Math.round((taxableMinor * orderPricingConfig.taxRateBasisPoints) / 10_000);
  return {
    subtotalMinor,
    discountMinor,
    deliveryFeeMinor,
    platformFeeMinor,
    taxMinor,
    finalTotalMinor: taxableMinor + deliveryFeeMinor + platformFeeMinor + taxMinor,
  };
}

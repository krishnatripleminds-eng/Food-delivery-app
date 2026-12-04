export const orderPricingConfig = {
  platformFeeMinor: 2000,
  taxRateBasisPoints: 500,
} as const;

export type OrderPricingInput = {
  lineTotalsMinor: number[];
  deliveryFeeMinor: number;
  couponCode?: string | null;
  restaurantBusinessType?: "RESTAURANT" | "HOTEL";
};

export function calculateAuthoritativeOrderTotals(input: OrderPricingInput) {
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

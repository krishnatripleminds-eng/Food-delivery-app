import type { BusinessType, FoodType } from "@/types/discovery";

export interface CartCustomizationSelection {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  priceDeltaMinor: number;
}

export interface CartItem {
  id: string;
  menuItemId: string;
  merchantId: string;
  merchantName: string;
  merchantBusinessType: BusinessType;
  merchantEtaLabel: string;
  merchantDeliveryFeeMinor: number;
  name: string;
  image: string;
  imageAlt: string;
  foodType: FoodType;
  basePriceMinor: number;
  quantity: number;
  selectedCustomizations: CartCustomizationSelection[];
  customizationTotalMinor: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

export type CouponDiscountType = "FIXED" | "PERCENT" | "FREE_DELIVERY";

export interface AppliedCoupon {
  code: string;
  label: string;
  discountType: CouponDiscountType;
  value: number;
  maximumDiscountMinor?: number;
}

export interface CartState {
  version: 1;
  merchantId: string | null;
  merchantName: string | null;
  items: CartItem[];
  coupon: AppliedCoupon | null;
}

export interface CartPricingConfig {
  platformFeeMinor: number;
  taxRateBasisPoints: number;
}

export interface CartTotals {
  subtotalMinor: number;
  discountMinor: number;
  deliveryFeeMinor: number;
  platformFeeMinor: number;
  taxMinor: number;
  finalTotalMinor: number;
}

export type CouponValidationStatus =
  | "VALID"
  | "INVALID"
  | "EXPIRED"
  | "MINIMUM_NOT_MET"
  | "MERCHANT_NOT_ELIGIBLE";

export interface CouponValidationResult {
  status: CouponValidationStatus;
  message: string;
  coupon?: AppliedCoupon;
}

export interface CartValidationIssue {
  code:
    | "MERCHANT_MISSING"
    | "ITEM_MISSING"
    | "ITEM_UNAVAILABLE"
    | "INVALID_QUANTITY"
    | "INVALID_CUSTOMIZATION";
  itemId?: string;
  message: string;
}

export interface CartValidationResult {
  valid: boolean;
  issues: CartValidationIssue[];
}

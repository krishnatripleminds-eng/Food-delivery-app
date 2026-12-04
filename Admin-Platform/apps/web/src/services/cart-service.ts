import type {
  AppliedCoupon,
  CartItem,
  CartPricingConfig,
  CartState,
  CartTotals,
  CartValidationResult,
} from "@/types/cart";
import type { Merchant } from "@/types/discovery";
import type { CustomizationSelections, MenuItem } from "@/types/merchant-detail";
import { customizationGroupsForItem } from "@/features/merchant/merchant-menu-state";

export const emptyCart: CartState = {
  version: 1,
  merchantId: null,
  merchantName: null,
  items: [],
  coupon: null,
};

export const mockCartPricingConfig: CartPricingConfig = {
  ...orderPricingConfig,
};

export function formatCartMoney(amountMinor: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);
}

export function cartItemCount(cart: CartState) {
  return cart.items.reduce((total, item) => total + item.quantity, 0);
}

export function createCartItem(
  item: MenuItem,
  merchant: Merchant,
  quantity: number,
  selections: CustomizationSelections,
  stableId?: string,
): CartItem {
  const customizationGroups = Array.isArray(item.customizationGroups)
    ? customizationGroupsForItem(item)
    : [];
  const safeSelections = selections && typeof selections === "object" ? selections : {};
  const selectedCustomizations = customizationGroups.flatMap((group) =>
    group.options
      .filter((option) => safeSelections[group.id]?.includes(option.id))
      .map((option) => ({
        groupId: group.id,
        groupName: group.name,
        optionId: option.id,
        optionName: option.name,
        priceDeltaMinor: option.priceDeltaMinor,
      })),
  );
  const customizationTotalMinor = selectedCustomizations.reduce(
    (total, selection) => total + selection.priceDeltaMinor,
    0,
  );
  const optionKey = selectedCustomizations
    .map((selection) => `${selection.groupId}:${selection.optionId}`)
    .toSorted()
    .join("|");
  const unitPriceMinor = item.priceMinor + customizationTotalMinor;
  const safeQuantity = Math.max(1, Math.min(20, Math.trunc(quantity)));

  return {
    id: stableId ?? `${item.id}::${optionKey || "standard"}`,
    menuItemId: item.id,
    merchantId: merchant.id,
    merchantName: merchant.name,
    merchantBusinessType: merchant.businessType,
    merchantEtaLabel: `${merchant.etaMinutes.min}–${merchant.etaMinutes.max} min`,
    merchantDeliveryFeeMinor: merchant.deliveryFeeMinor,
    name: item.name,
    image: item.image,
    imageAlt: item.imageAlt,
    foodType: item.foodType,
    basePriceMinor: item.priceMinor,
    quantity: safeQuantity,
    selectedCustomizations,
    customizationTotalMinor,
    unitPriceMinor,
    lineTotalMinor: unitPriceMinor * safeQuantity,
  };
}

export function addCartItem(cart: CartState, item: CartItem) {
  if (cart.merchantId && cart.merchantId !== item.merchantId) {
    return { status: "CONFLICT" as const, cart };
  }
  const existing = cart.items.find((line) => line.id === item.id);
  const items = existing
    ? cart.items.map((line) =>
        line.id === item.id
          ? updateCartItemQuantity(line, Math.min(20, line.quantity + item.quantity))
          : line,
      )
    : [...cart.items, item];
  return {
    status: "ADDED" as const,
    cart: {
      ...cart,
      merchantId: item.merchantId,
      merchantName: item.merchantName,
      items,
    },
  };
}

export function replaceCartWithItem(item: CartItem): CartState {
  return {
    ...emptyCart,
    merchantId: item.merchantId,
    merchantName: item.merchantName,
    items: [item],
  };
}

export function updateCartItemQuantity(item: CartItem, quantity: number): CartItem {
  const safeQuantity = Math.max(1, Math.min(20, Math.trunc(quantity)));
  return { ...item, quantity: safeQuantity, lineTotalMinor: item.unitPriceMinor * safeQuantity };
}

export function updateCartLine(cart: CartState, item: CartItem): CartState {
  return { ...cart, items: cart.items.map((line) => (line.id === item.id ? item : line)) };
}

/**
 * Keeps a locally persisted demo cart navigable when the public restaurant
 * lookup is temporarily unavailable. The order API still revalidates the
 * restaurant, menu, prices, and availability at submission time.
 */
export function cartBackedMerchant(cart: CartState): Merchant | null {
  const item = cart.items[0];
  if (!item || !cart.merchantId || !cart.merchantName) return null;
  const etaMatch = item.merchantEtaLabel.match(/(\d+)\D+(\d+)/);
  return {
    id: cart.merchantId,
    name: cart.merchantName,
    businessType: item.merchantBusinessType,
    image: item.image,
    imageAlt: `${cart.merchantName} restaurant`,
    rating: 0,
    ratingCount: 0,
    cuisine: [item.merchantBusinessType === "HOTEL" ? "Hotel kitchen" : "Local favourites"],
    etaMinutes: {
      min: etaMatch ? Number(etaMatch[1]) : 30,
      max: etaMatch ? Number(etaMatch[2]) : 45,
    },
    deliveryFeeMinor: item.merchantDeliveryFeeMinor,
    isOpen: true,
    dietaryAvailability: item.foodType === "NON_VEG" ? ["NON_VEG"] : ["VEG"],
    area: "Location available at checkout",
    distanceKm: 0,
    priceLevel: 2,
  };
}

export function cartBackedMenu(cart: CartState): MenuItem[] {
  return cart.items.map((item) => {
    const menuItem: MenuItem = {
    id: item.menuItemId,
    merchantId: item.merchantId,
    categoryId: "cart-recovery",
    name: item.name,
    description: "",
    image: item.image,
    imageAlt: item.imageAlt,
    priceMinor: item.basePriceMinor,
    foodType: item.foodType,
    available: true,
    isPopular: false,
    customizationGroups: [],
    };
    return { ...menuItem, customizationGroups: customizationGroupsForItem(menuItem) };
  });
}

export function removeCartItem(cart: CartState, itemId: string): CartState {
  const items = cart.items.filter((item) => item.id !== itemId);
  return items.length ? { ...cart, items } : { ...emptyCart };
}

export function calculateCartTotals(
  cart: CartState,
  config: CartPricingConfig = mockCartPricingConfig,
): CartTotals {
  const deliveryFeeBeforeDiscount = cart.items[0]?.merchantDeliveryFeeMinor ?? 0;
  if (
    config.platformFeeMinor !== orderPricingConfig.platformFeeMinor ||
    config.taxRateBasisPoints !== orderPricingConfig.taxRateBasisPoints
  ) {
    const subtotalMinor = cart.items.reduce((total, item) => total + item.lineTotalMinor, 0);
    const discountMinor = 0;
    const platformFeeMinor = subtotalMinor ? config.platformFeeMinor : 0;
    const taxMinor = Math.round((subtotalMinor * config.taxRateBasisPoints) / 10_000);
    return {
      subtotalMinor,
      discountMinor,
      deliveryFeeMinor: deliveryFeeBeforeDiscount,
      platformFeeMinor,
      taxMinor,
      finalTotalMinor: subtotalMinor + deliveryFeeBeforeDiscount + platformFeeMinor + taxMinor,
    };
  }
  return calculateAuthoritativeOrderTotals({
    lineTotalsMinor: cart.items.map((item) => item.lineTotalMinor),
    deliveryFeeMinor: deliveryFeeBeforeDiscount,
    couponCode: cart.coupon?.code,
    restaurantBusinessType: cart.items[0]?.merchantBusinessType,
  });
}

export function cartItemSelections(item: CartItem): CustomizationSelections {
  return item.selectedCustomizations.reduce<CustomizationSelections>((selections, option) => {
    selections[option.groupId] = [...(selections[option.groupId] ?? []), option.optionId];
    return selections;
  }, {});
}

export function applyCartCoupon(cart: CartState, coupon: AppliedCoupon): CartState {
  return { ...cart, coupon };
}

export function validateCart(
  cart: CartState,
  merchant: Merchant | null,
  menuItems: MenuItem[],
): CartValidationResult {
  const issues: CartValidationResult["issues"] = [];
  if (!merchant || merchant.id !== cart.merchantId) {
    issues.push({ code: "MERCHANT_MISSING", message: "This cart's restaurant is unavailable." });
  }
  for (const cartItem of cart.items) {
    const menuItem = menuItems.find((item) => item.id === cartItem.menuItemId);
    if (!menuItem) {
      issues.push({
        code: "ITEM_MISSING",
        itemId: cartItem.id,
        message: `${cartItem.name} is no longer on the menu.`,
      });
      continue;
    }
    if (!menuItem.available) {
      issues.push({
        code: "ITEM_UNAVAILABLE",
        itemId: cartItem.id,
        message: `${cartItem.name} is currently unavailable.`,
      });
    }
    if (!Number.isInteger(cartItem.quantity) || cartItem.quantity < 1 || cartItem.quantity > 20) {
      issues.push({
        code: "INVALID_QUANTITY",
        itemId: cartItem.id,
        message: `${cartItem.name} has an invalid quantity.`,
      });
    }
    for (const group of menuItem.customizationGroups.filter((candidate) => candidate.required)) {
      const selected = cartItem.selectedCustomizations.filter(
        (option) => option.groupId === group.id,
      );
      if (selected.length < group.minimumSelections) {
        issues.push({
          code: "INVALID_CUSTOMIZATION",
          itemId: cartItem.id,
          message: `${cartItem.name} needs a ${group.name.toLocaleLowerCase()} selection.`,
        });
      }
    }
  }
  return { valid: cart.items.length > 0 && issues.length === 0, issues };
}

import { calculateAuthoritativeOrderTotals, orderPricingConfig } from "@food-delivery/contracts";

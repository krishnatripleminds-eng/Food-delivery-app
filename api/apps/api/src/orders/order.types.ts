export type RestaurantOrderStatus =
  | "PLACED"
  | "ACCEPTED"
  | "PREPARING"
  | "READY_FOR_PICKUP"
  | "ASSIGNED"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "REJECTED"
  | "CANCELLED";

export interface PlaceOrderSelectionInput {
  groupId: string;
  optionIds: string[];
}

export interface PlaceOrderItemInput {
  menuItemId: string;
  quantity: number;
  selections: PlaceOrderSelectionInput[];
}

export interface PlaceOrderInput {
  idempotencyKey: string;
  restaurantId: string;
  deliveryAddressId: string;
  items: PlaceOrderItemInput[];
  couponCode?: string | null;
  deliveryInstructions?: string | null;
  paymentMethod: "UPI" | "CARD" | "WALLET" | "NET_BANKING" | "COD";
}

export interface OrderCustomizationSnapshot {
  groupId: string;
  groupName: string;
  optionId: string;
  optionName: string;
  priceDeltaMinor: number;
}

export interface ValidatedOrderLine {
  menuItemId: string;
  name: string;
  imageUrl: string | null;
  dietaryType: "VEG" | "NON_VEG" | "VEGAN" | "EGG" | "OTHER" | "ALCOHOLIC" | "NON_ALCOHOLIC";
  basePriceMinor: number;
  quantity: number;
  customizations: OrderCustomizationSnapshot[];
  customizationTotalMinor: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
}

import type { CartItem, CartState, CartTotals } from "@/types/cart";
import type { BusinessType } from "@/types/discovery";

export type AddressLabel = "HOME" | "WORK" | "OTHER";

export interface DeliveryAddress {
  id: string;
  label: AddressLabel;
  recipientName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  latitude?: number;
  longitude?: number;
  deliveryInstructions: string;
  isDefault: boolean;
}

export type DeliveryPreference = "STANDARD";

export type PaymentMethod = "UPI" | "CARD" | "WALLET" | "NET_BANKING" | "COD";

export interface PaymentMethodAvailability {
  id: PaymentMethod;
  name: string;
  description: string;
  available: boolean;
  unavailableReason?: string;
}

export interface PaymentDetails {
  acknowledgedProviderHandoff: boolean;
  walletProvider: string;
  bankId: string;
}

export type CheckoutStatus = "EDITING" | "VALIDATING" | "SUBMITTING" | "CONFIRMED" | "ERROR";

export interface CheckoutState {
  version: 1;
  addresses: DeliveryAddress[];
  selectedAddressId: string | null;
  contactPhone: string;
  deliveryInstructions: string;
  contactlessDelivery: boolean;
  deliveryPreference: DeliveryPreference;
  paymentMethod: PaymentMethod | null;
  paymentDetails: PaymentDetails;
  pricingSnapshotMinor: number | null;
  status: CheckoutStatus;
}

export type CheckoutValidationCode =
  | "CART_INVALID"
  | "ADDRESS_REQUIRED"
  | "ADDRESS_INVALID"
  | "CONTACT_REQUIRED"
  | "INSTRUCTIONS_TOO_LONG"
  | "PAYMENT_REQUIRED"
  | "PAYMENT_UNAVAILABLE"
  | "PAYMENT_DETAILS_REQUIRED"
  | "PRICE_CHANGED";

export interface CheckoutValidationIssue {
  code: CheckoutValidationCode;
  message: string;
  field?: string;
}

export interface CheckoutValidationResult {
  valid: boolean;
  issues: CheckoutValidationIssue[];
}

export interface OrderConfirmation {
  orderNumber: string;
  /** Persisted placement timestamp used by the confirmation summary. */
  placedAt?: string;
  merchant: {
    id: string;
    name: string;
    businessType: BusinessType;
  };
  items: CartItem[];
  totalMinor: number;
  paymentMethod: PaymentMethod;
  paymentStatus:
    | "PAYMENT_PENDING"
    | "PAYMENT_FAILED"
    | "PAYMENT_CANCELLED"
    | "PAYMENT_NOT_REQUIRED"
    | "PAID"
    | "REFUNDED"
    | "REFUND_POLICY_APPLIES";
  estimatedDeliveryTime: string;
  deliveryAddress: DeliveryAddress;
  status: "PLACED";
  totals: CartTotals;
}

export interface CheckoutValidationContext {
  cart: CartState;
  totals: CartTotals;
  cartValid: boolean;
  paymentMethods: PaymentMethodAvailability[];
}

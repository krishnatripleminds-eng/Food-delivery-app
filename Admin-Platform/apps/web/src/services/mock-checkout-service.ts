import type { CheckoutService } from "@/services/checkout-service";
import { validateDeliveryAddress } from "@/services/checkout-service";
import type {
  CheckoutState,
  CheckoutValidationContext,
  CheckoutValidationIssue,
  DeliveryAddress,
  PaymentMethodAvailability,
} from "@/types/checkout";

export const checkoutLocaleConfig = {
  countryCode: "IN",
  currency: "INR",
  postalCodePattern: /^\d{6}$/,
  instructionsMaximumLength: 250,
} as const;

export const initialMockAddresses: DeliveryAddress[] = [
  {
    id: "address-home-demo",
    label: "HOME",
    recipientName: "Demo Customer",
    phone: "+91 9876543210",
    addressLine1: "42 Market Street",
    addressLine2: "Indiranagar",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560038",
    deliveryInstructions: "",
    isDefault: true,
  },
  {
    id: "address-work-demo",
    label: "WORK",
    recipientName: "Demo Customer",
    phone: "+91 9876543210",
    addressLine1: "18 Residency Road",
    addressLine2: "Reception desk",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560025",
    deliveryInstructions: "Leave with reception",
    isDefault: false,
  },
];

export const initialCheckoutState: CheckoutState = {
  version: 1,
  addresses: initialMockAddresses,
  selectedAddressId: initialMockAddresses[0]?.id ?? null,
  contactPhone: initialMockAddresses[0]?.phone ?? "",
  deliveryInstructions: "",
  contactlessDelivery: false,
  deliveryPreference: "STANDARD",
  paymentMethod: null,
  paymentDetails: {
    acknowledgedProviderHandoff: false,
    walletProvider: "",
    bankId: "",
  },
  pricingSnapshotMinor: null,
  status: "EDITING",
};

export function paymentMethodsForTotal(
  totalMinor: number,
  onlinePaymentsAvailable = true,
): PaymentMethodAvailability[] {
  const unavailableReason = "Online payment is unavailable until a provider is configured.";
  return [
    {
      id: "UPI",
      name: "UPI",
      description: "Continue through the configured secure UPI provider.",
      available: onlinePaymentsAvailable,
      unavailableReason,
    },
    {
      id: "CARD",
      name: "Credit / Debit Card",
      description: "Continue through the configured secure card provider.",
      available: onlinePaymentsAvailable,
      unavailableReason,
    },
    {
      id: "WALLET",
      name: "Wallet",
      description: "Continue through the configured wallet provider.",
      available: onlinePaymentsAvailable,
      unavailableReason,
    },
    {
      id: "NET_BANKING",
      name: "Net Banking",
      description: "Continue through the configured banking provider.",
      available: onlinePaymentsAvailable,
      unavailableReason,
    },
    {
      id: "COD",
      name: "Cash on Delivery",
      description: "Pay when your order arrives.",
      available: totalMinor <= 200000,
      unavailableReason:
        totalMinor > 200000
          ? "Cash on Delivery isn't available above ₹2,000 in this demo."
          : undefined,
    },
  ];
}

function paymentDetailsReady(state: CheckoutState) {
  if (state.paymentMethod === "COD") return true;
  if (state.paymentMethod === "WALLET") return Boolean(state.paymentDetails.walletProvider);
  if (state.paymentMethod === "NET_BANKING") return Boolean(state.paymentDetails.bankId);
  return state.paymentDetails.acknowledgedProviderHandoff;
}

export function validateMockCheckout(state: CheckoutState, context: CheckoutValidationContext) {
  const issues: CheckoutValidationIssue[] = [];
  if (!context.cartValid) {
    issues.push({ code: "CART_INVALID", message: "Your cart needs attention before checkout." });
  }
  const address =
    state.addresses.find((candidate) => candidate.id === state.selectedAddressId) ?? null;
  const addressIssues = validateDeliveryAddress(address);
  if (!address)
    issues.push({
      code: "ADDRESS_REQUIRED",
      field: "address",
      message: addressIssues[0] ?? "Select a delivery address.",
    });
  else if (addressIssues.length) {
    issues.push({
      code: "ADDRESS_INVALID",
      field: "address",
      message: addressIssues[0] ?? "Complete the selected delivery address.",
    });
  }
  if (!/^\+?91[ -]?[6-9]\d{9}$/.test(state.contactPhone.replaceAll(" ", ""))) {
    issues.push({
      code: "CONTACT_REQUIRED",
      field: "contact-phone",
      message: "Add a valid delivery contact number.",
    });
  }
  if (state.deliveryInstructions.length > checkoutLocaleConfig.instructionsMaximumLength) {
    issues.push({
      code: "INSTRUCTIONS_TOO_LONG",
      field: "delivery-instructions",
      message: "Delivery instructions must be 250 characters or fewer.",
    });
  }
  if (!state.paymentMethod) {
    issues.push({
      code: "PAYMENT_REQUIRED",
      field: "payment-method",
      message: "Choose a payment method.",
    });
  } else {
    const availability = context.paymentMethods.find((method) => method.id === state.paymentMethod);
    if (!availability?.available) {
      issues.push({
        code: "PAYMENT_UNAVAILABLE",
        field: "payment-method",
        message: availability?.unavailableReason ?? "This payment method is unavailable.",
      });
    } else if (!paymentDetailsReady(state)) {
      issues.push({
        code: "PAYMENT_DETAILS_REQUIRED",
        field: "payment-details",
        message: "Confirm that you will continue to the secure payment provider.",
      });
    }
  }
  if (
    state.pricingSnapshotMinor !== null &&
    state.pricingSnapshotMinor !== context.totals.finalTotalMinor
  ) {
    issues.push({
      code: "PRICE_CHANGED",
      message: "Your order total has changed. Review the cart before continuing.",
    });
  }
  return { valid: issues.length === 0, issues };
}

export const mockCheckoutService: CheckoutService = {
  async getCheckoutState() {
    return structuredClone(initialCheckoutState);
  },
  async getAvailablePaymentMethods(totalMinor) {
    return structuredClone(paymentMethodsForTotal(totalMinor));
  },
  validateCheckout(state, context) {
    return validateMockCheckout(state, context);
  },
};

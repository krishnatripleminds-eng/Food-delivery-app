import type {
  CheckoutState,
  CheckoutValidationContext,
  CheckoutValidationResult,
  DeliveryAddress,
  PaymentMethodAvailability,
} from "@/types/checkout";

export interface CheckoutService {
  getCheckoutState(): Promise<CheckoutState>;
  getAvailablePaymentMethods(totalMinor: number): Promise<PaymentMethodAvailability[]>;
  validateCheckout(
    state: CheckoutState,
    context: CheckoutValidationContext,
  ): CheckoutValidationResult;
}

export function validateDeliveryAddress(address: DeliveryAddress | null) {
  if (!address) return ["Select a delivery address."];
  const issues: string[] = [];
  if (!address.recipientName.trim()) issues.push("Enter the recipient name.");
  if (!/^\+?91[ -]?[6-9]\d{9}$/.test(address.phone.replaceAll(" ", ""))) {
    issues.push("Enter a valid Indian mobile number.");
  }
  if (!address.addressLine1.trim()) issues.push("Enter the street address.");
  if (!address.city.trim()) issues.push("Enter the city.");
  if (!address.state.trim()) issues.push("Enter the state.");
  if (!/^\d{6}$/.test(address.postalCode)) issues.push("Enter a valid 6-digit PIN code.");
  return issues;
}

export function addCheckoutAddress(state: CheckoutState, address: DeliveryAddress): CheckoutState {
  return {
    ...state,
    addresses: [
      ...state.addresses.map((candidate) =>
        address.isDefault ? { ...candidate, isDefault: false } : candidate,
      ),
      address,
    ],
    selectedAddressId: address.id,
    contactPhone: address.phone,
  };
}

export function updateCheckoutAddress(
  state: CheckoutState,
  address: DeliveryAddress,
): CheckoutState {
  return {
    ...state,
    addresses: state.addresses.map((candidate) => {
      if (candidate.id === address.id) return address;
      return address.isDefault ? { ...candidate, isDefault: false } : candidate;
    }),
    contactPhone: state.selectedAddressId === address.id ? address.phone : state.contactPhone,
  };
}

export function removeCheckoutAddress(state: CheckoutState, addressId: string): CheckoutState {
  const addresses = state.addresses.filter((address) => address.id !== addressId);
  const selectedAddressId =
    state.selectedAddressId === addressId
      ? (addresses.find((address) => address.isDefault)?.id ?? addresses[0]?.id ?? null)
      : state.selectedAddressId;
  const selected = addresses.find((address) => address.id === selectedAddressId);
  return { ...state, addresses, selectedAddressId, contactPhone: selected?.phone ?? "" };
}

export function selectCheckoutAddress(state: CheckoutState, addressId: string): CheckoutState {
  const selected = state.addresses.find((address) => address.id === addressId);
  return selected
    ? { ...state, selectedAddressId: addressId, contactPhone: selected.phone }
    : state;
}

export function checkoutProfileCompletionHref(returnTo = "/checkout") {
  return `/complete-profile?source=google&returnTo=${encodeURIComponent(returnTo)}&field=phone`;
}

export function createCheckoutSubmissionGuard() {
  let locked = false;
  return {
    tryAcquire() {
      if (locked) return false;
      locked = true;
      return true;
    },
    release() {
      locked = false;
    },
    isLocked() {
      return locked;
    },
  };
}

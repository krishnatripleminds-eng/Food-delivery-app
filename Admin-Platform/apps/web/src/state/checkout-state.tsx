"use client";

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import {
  addCheckoutAddress,
  removeCheckoutAddress,
  selectCheckoutAddress,
  updateCheckoutAddress,
} from "@/services/checkout-service";
import { customerAccountService, type SavedAddress } from "@/services/customer-account-service";
import { initialCheckoutState } from "@/services/mock-checkout-service";
import { useAuthSession } from "@/state/auth-session";
import type {
  CheckoutState,
  DeliveryAddress,
  OrderConfirmation,
  PaymentDetails,
  PaymentMethod,
} from "@/types/checkout";

const CHECKOUT_STORAGE_KEY = "food-delivery-checkout-v2";
const CONFIRMATION_STORAGE_KEY = "food-delivery-confirmation-v2";

interface CheckoutContextValue {
  checkout: CheckoutState;
  confirmation: OrderConfirmation | null;
  hydrated: boolean;
  setCheckout: (state: CheckoutState) => void;
  selectAddress: (addressId: string) => void;
  addAddress: (address: DeliveryAddress) => Promise<void>;
  updateAddress: (address: DeliveryAddress) => Promise<void>;
  removeAddress: (addressId: string) => Promise<void>;
  setContactPhone: (phone: string) => void;
  setInstructions: (instructions: string) => void;
  setContactless: (contactless: boolean) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setPaymentDetails: (details: Partial<PaymentDetails>) => void;
  setPricingSnapshot: (totalMinor: number | null) => void;
  setConfirmation: (confirmation: OrderConfirmation) => void;
}

const CheckoutContext = createContext<CheckoutContextValue | null>(null);

function isCheckoutState(value: unknown): value is CheckoutState {
  return Boolean(
    value &&
      typeof value === "object" &&
      (value as Partial<CheckoutState>).version === 1 &&
      Array.isArray((value as Partial<CheckoutState>).addresses),
  );
}

function isOrderConfirmation(value: unknown): value is OrderConfirmation {
  return Boolean(
    value &&
      typeof value === "object" &&
      typeof (value as Partial<OrderConfirmation>).orderNumber === "string",
  );
}

function toCheckoutAddress(address: SavedAddress): DeliveryAddress {
  return {
    id: address.id,
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 ?? address.landmark ?? "",
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    latitude: address.latitude ?? undefined,
    longitude: address.longitude ?? undefined,
    deliveryInstructions: "",
    isDefault: address.isDefault,
  };
}

function savedAddressInput(address: DeliveryAddress) {
  return {
    label: address.label,
    recipientName: address.recipientName,
    phone: address.phone,
    addressLine1: address.addressLine1,
    addressLine2: address.addressLine2 || null,
    landmark: null,
    locality: address.addressLine2 || null,
    city: address.city,
    district: null,
    state: address.state,
    postalCode: address.postalCode,
    countryCode: "IN",
    latitude: address.latitude,
    longitude: address.longitude,
    source: "MANUAL" as const,
    isDefault: address.isDefault,
  };
}

export function CheckoutProvider({ children }: { children: ReactNode }) {
  const session = useAuthSession();
  const [checkout, setCheckout] = useState<CheckoutState>(initialCheckoutState);
  const [confirmation, setConfirmationState] = useState<OrderConfirmation | null>(null);
  const [storageHydrated, setStorageHydrated] = useState(false);
  const [addressesHydrated, setAddressesHydrated] = useState(false);

  useEffect(() => {
    try {
      const storedCheckout = globalThis.sessionStorage.getItem(CHECKOUT_STORAGE_KEY);
      const parsedCheckout: unknown = storedCheckout ? JSON.parse(storedCheckout) : null;
      if (isCheckoutState(parsedCheckout)) setCheckout(parsedCheckout);
      const storedConfirmation = globalThis.sessionStorage.getItem(CONFIRMATION_STORAGE_KEY);
      const parsedConfirmation: unknown = storedConfirmation
        ? JSON.parse(storedConfirmation)
        : null;
      if (isOrderConfirmation(parsedConfirmation)) setConfirmationState(parsedConfirmation);
    } catch {
      // A clean checkout state remains available when browser storage cannot be read.
    } finally {
      setStorageHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!storageHydrated) return;
    globalThis.sessionStorage.setItem(CHECKOUT_STORAGE_KEY, JSON.stringify(checkout));
  }, [checkout, storageHydrated]);

  useEffect(() => {
    if (session.status === "LOADING") return;
    if (session.status === "SIGNED_OUT") {
      setAddressesHydrated(true);
      return;
    }
    // Checkout must hydrate persisted addresses for any signed-in session.
    // The client role can be stale after a refresh, and keeping demo fallback
    // IDs in that state causes the order API's UUID validation to fail.
    setAddressesHydrated(false);
    void customerAccountService
      .listAddresses()
      .then((addresses) => {
        const next = addresses.map(toCheckoutAddress);
        setCheckout((current) => ({
          ...current,
          addresses: next,
          selectedAddressId:
            next.find((address) => address.id === current.selectedAddressId)?.id ??
            next.find((address) => address.isDefault)?.id ??
            next[0]?.id ??
            null,
          contactPhone:
            next.find((address) => address.id === current.selectedAddressId)?.phone ??
            next.find((address) => address.isDefault)?.phone ??
            next[0]?.phone ??
            current.contactPhone,
        }));
      })
      .catch(() => {
        // Never retain demo address identifiers for an authenticated order.
        // They are not database UUIDs and would make the order API reject the
        // entire request with an opaque "Invalid UUID" error.
        setCheckout((current) => ({
          ...current,
          addresses: [],
          selectedAddressId: null,
          contactPhone: "",
        }));
      })
      .finally(() => {
        setAddressesHydrated(true);
      });
  }, [session.status]);

  const hydrated = storageHydrated && session.status !== "LOADING" && addressesHydrated;

  const value = useMemo<CheckoutContextValue>(
    () => ({
      checkout,
      confirmation,
      hydrated,
      setCheckout,
      selectAddress: (addressId) => setCheckout((state) => selectCheckoutAddress(state, addressId)),
      addAddress: async (address) => {
        const saved = await customerAccountService.createAddress(savedAddressInput(address));
        setCheckout((state) => addCheckoutAddress(state, toCheckoutAddress(saved)));
      },
      updateAddress: async (address) => {
        const saved = await customerAccountService.updateAddress(
          address.id,
          savedAddressInput(address),
        );
        setCheckout((state) => updateCheckoutAddress(state, toCheckoutAddress(saved)));
      },
      removeAddress: async (addressId) => {
        await customerAccountService.removeAddress(addressId);
        setCheckout((state) => removeCheckoutAddress(state, addressId));
      },
      setContactPhone: (contactPhone) => setCheckout((state) => ({ ...state, contactPhone })),
      setInstructions: (deliveryInstructions) =>
        setCheckout((state) => ({ ...state, deliveryInstructions })),
      setContactless: (contactlessDelivery) =>
        setCheckout((state) => ({ ...state, contactlessDelivery })),
      setPaymentMethod: (paymentMethod) =>
        setCheckout((state) => ({
          ...state,
          paymentMethod,
          paymentDetails: {
            acknowledgedProviderHandoff: false,
            walletProvider: "",
            bankId: "",
          },
        })),
      setPaymentDetails: (details) =>
        setCheckout((state) => ({
          ...state,
          paymentDetails: { ...state.paymentDetails, ...details },
        })),
      setPricingSnapshot: (pricingSnapshotMinor) =>
        setCheckout((state) => ({ ...state, pricingSnapshotMinor })),
      setConfirmation: (nextConfirmation) => {
        setConfirmationState(nextConfirmation);
        globalThis.sessionStorage.setItem(
          CONFIRMATION_STORAGE_KEY,
          JSON.stringify(nextConfirmation),
        );
      },
    }),
    [checkout, confirmation, hydrated],
  );

  return <CheckoutContext.Provider value={value}>{children}</CheckoutContext.Provider>;
}

export function useCheckout() {
  const value = useContext(CheckoutContext);
  if (!value) throw new Error("useCheckout must be used inside CheckoutProvider");
  return value;
}

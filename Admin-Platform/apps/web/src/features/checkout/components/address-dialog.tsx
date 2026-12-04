"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { CloseIcon, LocationIcon } from "@/components/ui/icons";
import { validateDeliveryAddress } from "@/services/checkout-service";
import { useCustomerLocation } from "@/state/customer-location";
import type { AddressLabel, DeliveryAddress } from "@/types/checkout";

interface AddressDialogProps {
  address: DeliveryAddress | null;
  open: boolean;
  onClose: () => void;
  onSave: (address: DeliveryAddress) => Promise<void>;
}

function blankAddress(): DeliveryAddress {
  return {
    id: `address-demo-${Date.now()}`,
    label: "OTHER",
    recipientName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    postalCode: "",
    deliveryInstructions: "",
    isDefault: false,
  };
}

export function AddressDialog({ address, open, onClose, onSave }: AddressDialogProps) {
  const [draft, setDraft] = useState<DeliveryAddress>(() => address ?? blankAddress());
  const [errors, setErrors] = useState<string[]>([]);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [locationMessageTone, setLocationMessageTone] = useState<"success" | "error">("success");
  const [saving, setSaving] = useState(false);
  const { requestCurrentLocation, status: locationStatus } = useCustomerLocation();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(address ?? blankAddress());
    setErrors([]);
    setLocationMessage("");
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("keydown", closeOnEscape);
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, [address, onClose, open]);

  if (!open) return null;

  function update<K extends keyof DeliveryAddress>(key: K, value: DeliveryAddress[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    const nextErrors = validateDeliveryAddress(draft);
    setErrors(nextErrors);
    if (nextErrors.length) return;
    setSaving(true);
    try {
      await onSave(draft);
    } catch (error) {
      setErrors([error instanceof Error ? error.message : "The address could not be saved."]);
    } finally {
      setSaving(false);
    }
  }

  async function fillFromCurrentLocation() {
    setLocating(true);
    setLocationMessage("");
    try {
      const nextLocation = await requestCurrentLocation();
      if (!nextLocation) {
        setLocationMessage(
          "Location access was denied or unavailable. You can enter your address manually.",
        );
        setLocationMessageTone("error");
        return;
      }
      setDraft((current) => ({
        ...current,
        addressLine1: nextLocation.addressLine1 ?? current.addressLine1,
        addressLine2:
          nextLocation.locality ??
          nextLocation.area ??
          nextLocation.district ??
          current.addressLine2,
        city: nextLocation.city ?? current.city,
        latitude: nextLocation.latitude,
        longitude: nextLocation.longitude,
        postalCode: nextLocation.postalCode ?? current.postalCode,
        state: nextLocation.region ?? nextLocation.state ?? current.state,
      }));
      setLocationMessage(
        nextLocation.accuracy && nextLocation.accuracy > 100
          ? "Current location found. It may be approximate, so please review the address."
          : "Current location found. Please review the address before saving.",
      );
      setLocationMessageTone("success");
    } catch {
      setLocationMessage("We could not find your location. You can enter your address manually.");
      setLocationMessageTone("error");
    } finally {
      setLocating(false);
    }
  }

  return (
    <div className="checkout-dialog-backdrop">
      <section
        aria-describedby="address-dialog-description"
        aria-labelledby="address-dialog-title"
        aria-modal="true"
        className="address-dialog"
        role="dialog"
      >
        <button
          aria-label="Close address form"
          className="address-dialog__close"
          onClick={onClose}
          ref={closeRef}
          type="button"
        >
          <CloseIcon />
        </button>
        <span>{address ? "Edit saved address" : "New delivery address"}</span>
        <h2 id="address-dialog-title">Where should we deliver?</h2>
        <p id="address-dialog-description">
          Manual entry is always available. GPS is not required.
        </p>
        <div className="address-location-action">
          <button
            aria-busy={locating}
            className="button button--secondary"
            disabled={locating || locationStatus === "DENIED"}
            onClick={() => void fillFromCurrentLocation()}
            type="button"
          >
            <LocationIcon />
            {locating ? "Finding your location…" : "Use my current location"}
          </button>
          <p>Fill this address automatically. You can review and edit it before saving.</p>
          {locationMessage ? (
            <p
              className={`address-location-action__message address-location-action__message--${locationMessageTone}`}
              role="status"
            >
              {locationMessage}
            </p>
          ) : null}
        </div>
        {errors.length ? (
          <div className="address-dialog__errors" role="alert">
            {errors.map((error) => (
              <p key={error}>{error}</p>
            ))}
          </div>
        ) : null}
        <form className="address-form" onSubmit={save} noValidate>
          <label>
            <span>Address label</span>
            <select
              onChange={(event) => update("label", event.target.value as AddressLabel)}
              value={draft.label}
            >
              <option value="HOME">Home</option>
              <option value="WORK">Work</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          <label>
            <span>Recipient name</span>
            <input
              autoComplete="name"
              onChange={(event) => update("recipientName", event.target.value)}
              value={draft.recipientName}
            />
          </label>
          <label>
            <span>Mobile number</span>
            <input
              autoComplete="tel"
              inputMode="tel"
              onChange={(event) => update("phone", event.target.value)}
              placeholder="+91 9876543210"
              value={draft.phone}
            />
          </label>
          <label className="address-form__wide">
            <span>Address</span>
            <input
              autoComplete="address-line1"
              onChange={(event) => update("addressLine1", event.target.value)}
              value={draft.addressLine1}
            />
          </label>
          <label className="address-form__wide">
            <span>
              Area / Landmark <small>Optional</small>
            </span>
            <input
              autoComplete="address-line2"
              onChange={(event) => update("addressLine2", event.target.value)}
              value={draft.addressLine2}
            />
          </label>
          <label>
            <span>City</span>
            <input
              autoComplete="address-level2"
              onChange={(event) => update("city", event.target.value)}
              value={draft.city}
            />
          </label>
          <label>
            <span>State</span>
            <input
              autoComplete="address-level1"
              onChange={(event) => update("state", event.target.value)}
              value={draft.state}
            />
          </label>
          <label>
            <span>PIN code</span>
            <input
              autoComplete="postal-code"
              inputMode="numeric"
              maxLength={6}
              onChange={(event) => update("postalCode", event.target.value.replace(/\D/g, ""))}
              value={draft.postalCode}
            />
          </label>
          <label className="address-form__wide">
            <span>
              Address instructions <small>Optional</small>
            </span>
            <input
              onChange={(event) => update("deliveryInstructions", event.target.value)}
              value={draft.deliveryInstructions}
            />
          </label>
          <label className="address-form__default">
            <input
              checked={draft.isDefault}
              onChange={(event) => update("isDefault", event.target.checked)}
              type="checkbox"
            />
            <span>Use as default demo address</span>
          </label>
          <div className="address-form__actions">
            <button className="button button--secondary" onClick={onClose} type="button">
              Cancel
            </button>
            <button className="button button--primary" disabled={saving} type="submit">
              {saving ? "Saving…" : "Save address"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { CloseIcon, StarIcon } from "@/components/ui/icons";
import { RemoteImage } from "@/components/ui/remote-image";
import {
  changeQuantity,
  hasRequiredCustomizations,
  itemSubtotalMinor,
  customizationGroupsForItem,
  toggleCustomizationOption,
} from "@/features/merchant/merchant-menu-state";
import type { CustomizationSelections, MenuItem } from "@/types/merchant-detail";

interface CustomizationDialogProps {
  item: MenuItem | null;
  onClose: () => void;
  onConfirm: (item: MenuItem, quantity: number, selections: CustomizationSelections) => void;
  initialQuantity?: number;
  initialSelections?: CustomizationSelections;
  submitLabel?: string;
}

const emptySelections: CustomizationSelections = {};

function formatMoney(amountMinor: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);
}

export function CustomizationDialog({
  item,
  onClose,
  onConfirm,
  initialQuantity = 1,
  initialSelections = emptySelections,
  submitLabel = "Add",
}: CustomizationDialogProps) {
  const [selections, setSelections] = useState<CustomizationSelections>({});
  const [quantity, setQuantity] = useState(1);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!item) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelections({
      ["__portion"]: ["portion-full"],
      ...initialSelections,
    });
    setQuantity(initialQuantity);
    closeButtonRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previousFocus?.focus();
    };
  }, [initialQuantity, initialSelections, item, onClose]);

  if (!item) return null;
  const customizationGroups = customizationGroupsForItem(item);
  const canAdd = hasRequiredCustomizations(customizationGroups, selections);
  const subtotal = itemSubtotalMinor({ ...item, customizationGroups }, selections, quantity);

  return (
    <div className="customization-backdrop">
      <button
        aria-label="Close customization"
        className="customization-backdrop__dismiss"
        onClick={onClose}
        type="button"
      />
      <section
        aria-describedby="customization-description"
        aria-labelledby="customization-title"
        aria-modal="true"
        className="customization-dialog"
        role="dialog"
      >
        <button
          aria-label="Close customization"
          className="customization-dialog__close"
          onClick={onClose}
          ref={closeButtonRef}
          type="button"
        >
          <CloseIcon />
        </button>
        <div className="customization-dialog__media">
          <RemoteImage alt={item.imageAlt} fill sizes="520px" src={item.image} />
        </div>
        <div className="customization-dialog__body">
          <span
            className={`food-marker food-marker--${item.foodType.toLocaleLowerCase().replace("_", "-")}`}
            role="img"
            aria-label={item.foodType === "VEG" ? "Vegetarian" : "Non-vegetarian"}
          />
          <h2 id="customization-title">{item.name}</h2>
          <p id="customization-description">{item.description}</p>
          {item.rating ? (
            <span className="customization-rating">
              <StarIcon /> {item.rating.toFixed(1)}
            </span>
          ) : null}
          <div className="customization-groups">
            {customizationGroups.map((group) => (
              <fieldset key={group.id}>
                <legend>
                  <span>{group.name}</span>
                  <small>
                    {group.required ? "Required" : `Choose up to ${group.maximumSelections}`}
                  </small>
                </legend>
                {group.options.map((option) => (
                  <label key={option.id}>
                    <input
                      checked={selections[group.id]?.includes(option.id) ?? false}
                      disabled={!option.available}
                      name={group.id}
                      onChange={() =>
                        setSelections((current) =>
                          toggleCustomizationOption(current, group, option.id),
                        )
                      }
                      type={group.selectionType === "SINGLE" ? "radio" : "checkbox"}
                    />
                    <span>{option.name}</span>
                    <strong>
                      {option.priceDeltaMinor
                        ? `+${formatMoney(option.priceDeltaMinor)}`
                        : "Included"}
                    </strong>
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <div className="customization-dialog__footer">
            <fieldset className="menu-quantity">
              <legend className="sr-only">Item quantity</legend>
              <button
                aria-label="Decrease quantity"
                onClick={() => setQuantity((value) => changeQuantity(value, -1))}
                type="button"
              >
                −
              </button>
              <span>{quantity}</span>
              <button
                aria-label="Increase quantity"
                onClick={() => setQuantity((value) => changeQuantity(value, 1))}
                type="button"
              >
                +
              </button>
            </fieldset>
            <button
              className="button button--primary"
              disabled={!canAdd}
              onClick={() => onConfirm(item, quantity, selections)}
              type="button"
            >
              {submitLabel} • {formatMoney(subtotal)}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

"use client";

import { useEffect, useRef } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { RemoteImage } from "@/components/ui/remote-image";
import type { CartItem } from "@/types/cart";

interface MerchantConflictDialogProps {
  currentMerchantName: string;
  pendingItem: CartItem | null;
  onCancel: () => void;
  onReplace: (item: CartItem) => void;
}

export function MerchantConflictDialog({
  currentMerchantName,
  pendingItem,
  onCancel,
  onReplace,
}: MerchantConflictDialogProps) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!pendingItem) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    cancelRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, [onCancel, pendingItem]);

  if (!pendingItem) return null;
  return (
    <div className="cart-dialog-backdrop">
      <section
        aria-describedby="merchant-conflict-description"
        aria-labelledby="merchant-conflict-title"
        aria-modal="true"
        className="cart-dialog"
        role="dialog"
      >
        <div className="cart-dialog__preview">
          <div className="cart-dialog__preview-media">
            <RemoteImage
              alt={pendingItem.imageAlt}
              fill
              sizes="(max-width: 680px) 100vw, 280px"
              src={pendingItem.image}
            />
          </div>
          <div className="cart-dialog__preview-body">
            <span>{pendingItem.merchantName}</span>
            <h3>{pendingItem.name}</h3>
            <strong>₹{Math.round(pendingItem.unitPriceMinor / 100)}</strong>
          </div>
        </div>
        <div className="cart-dialog__content">
          <button
            aria-label="Close cart conflict"
            className="cart-dialog__close"
            onClick={onCancel}
            type="button"
          >
            <CloseIcon />
          </button>
          <span className="cart-dialog__eyebrow">One restaurant per cart</span>
          <h2 id="merchant-conflict-title">Start a new cart?</h2>
          <p id="merchant-conflict-description">
            Your cart contains items from <strong>{currentMerchantName}</strong>. Clear it before
            adding <strong>{pendingItem.name}</strong> from {pendingItem.merchantName}.
          </p>
          <div className="cart-dialog__actions">
            <button
              className="button button--secondary"
              onClick={onCancel}
              ref={cancelRef}
              type="button"
            >
              Keep current cart
            </button>
            <button
              className="button button--primary"
              onClick={() => onReplace(pendingItem)}
              type="button"
            >
              Clear cart &amp; add item
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

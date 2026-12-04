"use client";

import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "@/components/ui/icons";

const reasons = ["Changed my mind", "Ordered by mistake", "Taking too long", "Other"];

export function CancelOrderDialog({
  open,
  paid,
  onClose,
  onConfirm,
}: {
  open: boolean;
  paid: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [onClose, open]);
  if (!open) return null;
  return (
    <div className="order-dialog-backdrop">
      <section
        aria-describedby="cancel-description"
        aria-labelledby="cancel-title"
        aria-modal="true"
        className="cancel-dialog"
        role="dialog"
      >
        <button
          aria-label="Close cancellation dialog"
          className="cancel-dialog__close"
          onClick={onClose}
          ref={closeRef}
          type="button"
        >
          <CloseIcon />
        </button>
        <span>Order support</span>
        <h2 id="cancel-title">Cancel this order?</h2>
        <p id="cancel-description">
          We’ll stop the order and notify the restaurant and delivery team. Choose a reason to
          continue.
        </p>
        <fieldset>
          <legend>Choose a reason</legend>
          {reasons.map((item) => (
            <label key={item}>
              <input
                checked={reason === item}
                name="cancel-reason"
                onChange={() => {
                  setReason(item);
                  setError("");
                }}
                type="radio"
              />
              <span>{item}</span>
            </label>
          ))}
        </fieldset>
        {paid ? (
          <p className="cancel-dialog__policy">
            Any applicable refund will be handled according to the final order and payment policy.
          </p>
        ) : null}
        {error ? (
          <p className="cancel-dialog__error" role="alert">
            {error}
          </p>
        ) : null}
        <div className="cancel-dialog__actions">
          <button className="button button--secondary" onClick={onClose} type="button">
            Keep order
          </button>
          <button
            className="button button--primary"
            disabled={busy}
            onClick={async () => {
              if (!reason) {
                setError("Choose a cancellation reason.");
                return;
              }
              setBusy(true);
              try {
                await onConfirm(reason);
              } catch (confirmationError) {
                setError(
                  confirmationError instanceof Error
                    ? confirmationError.message
                    : "The order could not be cancelled.",
                );
              } finally {
                setBusy(false);
              }
            }}
            type="button"
          >
            {busy ? "Cancelling…" : "Cancel order"}
          </button>
        </div>
      </section>
    </div>
  );
}

"use client";

import { useState } from "react";
import { StarIcon, TruckIcon } from "@/components/ui/icons";
import type { DeliveryPartner } from "@/types/order";

export function PartnerCard({ partner }: { partner?: DeliveryPartner }) {
  const [message, setMessage] = useState("");
  if (!partner)
    return (
      <section className="partner-card partner-card--pending">
        <TruckIcon />
        <div>
          <h2>Partner assignment pending</h2>
          <p>Delivery-partner details will appear only after assignment.</p>
        </div>
      </section>
    );
  return (
    <section className="partner-card" aria-labelledby="partner-title">
      <div className="partner-card__avatar" aria-hidden="true">
        {partner.initials}
      </div>
      <div>
        <span>Your delivery partner</span>
        <h2 id="partner-title">{partner.name}</h2>
        <p>
          {partner.vehicleType} · <StarIcon width={14} height={14} /> {partner.rating}
        </p>
      </div>
      <div className="partner-card__actions">
        <button
          aria-label={`Call delivery partner ${partner.name}`}
          onClick={() => setMessage("Calling is a UI placeholder. No phone number was exposed.")}
          type="button"
        >
          Call
        </button>
        <button
          aria-label={`Message delivery partner ${partner.name}`}
          onClick={() => setMessage("Messaging will use a future privacy relay.")}
          type="button"
        >
          Message
        </button>
      </div>
      {message ? (
        <p className="partner-card__message" role="status">
          {message}
        </p>
      ) : null}
    </section>
  );
}

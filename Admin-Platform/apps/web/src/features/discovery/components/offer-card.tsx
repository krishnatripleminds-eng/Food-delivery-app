import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";
import { RemoteImage } from "@/components/ui/remote-image";
import { merchantDetailHref } from "@/services/discovery-service";
import type { Offer } from "@/types/discovery";

interface OfferCardProps {
  offer: Offer;
}

export function OfferCard({ offer }: OfferCardProps) {
  const destination = offer.merchantId ? merchantDetailHref(offer.merchantId) : "/discover#discover";
  const urgency = offer.id.includes("lunch")
    ? "Ends 3:30 PM"
    : offer.id.includes("delivery")
      ? "Limited today"
      : "Ends tonight";

  return (
    <article className={`offer-card offer-card--${offer.tone.toLocaleLowerCase()}`}>
      <span aria-hidden="true" className="offer-card__orbit" />
      <div className="offer-card__media">
        <RemoteImage
          alt={offer.imageAlt}
          fill
          sizes="(max-width: 700px) 80vw, 32vw"
          src={offer.image}
        />
      </div>
      <div className="offer-card__content">
        <div className="offer-card__topline">
          <p className="offer-card__eyebrow">{offer.eyebrow}</p>
          <span className="offer-card__timer">{urgency}</span>
        </div>
        <h3>{offer.title}</h3>
        <p>{offer.description}</p>
        <div className="offer-card__footer">
          <span className="offer-card__code">
            {offer.code ? (
              <>
                Use <strong>{offer.code}</strong>
              </>
            ) : (
              "Demo eligibility applies"
            )}
          </span>
          <Link
            aria-label={`${offer.merchantId ? "View restaurant for" : "Explore"} ${offer.title}`}
            className="icon-button offer-card__action"
            href={destination}
          >
            <ArrowRightIcon />
          </Link>
        </div>
      </div>
    </article>
  );
}

import Link from "next/link";
import { ArrowRightIcon, ClockIcon, StarIcon } from "@/components/ui/icons";
import { RemoteImage } from "@/components/ui/remote-image";
import { merchantDetailHref } from "@/services/discovery-service";
import type { Merchant } from "@/types/discovery";

interface MerchantCardProps {
  merchant: Merchant;
  href?: string;
  priority?: boolean;
}

function formatMoney(amountMinor: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);
}

export function MerchantCard({ merchant, href, priority = false }: MerchantCardProps) {
  const destination = href ?? merchantDetailHref(merchant.id);
  const cardContent = (
    <>
      <div className="merchant-card__media">
        <RemoteImage
          alt={merchant.imageAlt}
          fetchPriority={priority ? "high" : undefined}
          fill
          loading={priority ? "eager" : undefined}
          sizes="(max-width: 700px) 94vw, (max-width: 1100px) 45vw, 24vw"
          src={merchant.image}
          fallbackSrc={merchant.fallbackImage}
        />
        <div className="merchant-card__badges">
          {merchant.promoted ? <span className="merchant-card__promoted">Promoted</span> : null}
          <span className="merchant-card__type">
            {merchant.businessType === "HOTEL" ? "Hotel" : "Restaurant"}
          </span>
        </div>
        {merchant.offerLabel ? (
          <span className="merchant-card__offer">{merchant.offerLabel}</span>
        ) : null}
        {!merchant.isOpen ? <span className="merchant-card__closed">Closed</span> : null}
      </div>
      <div className="merchant-card__body">
        <div className="merchant-card__title-row">
          <div>
            <h3>{merchant.name}</h3>
            <p>
              {merchant.cuisine.join(" • ")} • {"₹".repeat(merchant.priceLevel)}
            </p>
          </div>
          <span aria-label={`${merchant.rating} out of 5 stars`} className="rating-pill" role="img">
            <StarIcon />
            {merchant.rating.toFixed(1)}
          </span>
        </div>
        <div className="merchant-card__delivery-row">
          <span className="eta-chip">
            <ClockIcon />
            <strong>
              {merchant.etaMinutes.min}–{merchant.etaMinutes.max} min
            </strong>
          </span>
          <span>{merchant.distanceKm.toFixed(1)} km</span>
          <span className={merchant.deliveryFeeMinor === 0 ? "free-delivery" : undefined}>
            {merchant.deliveryFeeMinor === 0
              ? "Free delivery"
              : `${formatMoney(merchant.deliveryFeeMinor)} delivery`}
          </span>
        </div>
        <div className="merchant-card__footer">
          <span>
            {merchant.area}
            {merchant.minimumOrderMinor ? ` • Min. ${formatMoney(merchant.minimumOrderMinor)}` : ""}
          </span>
          <span className="merchant-card__dietary">
            <span className="sr-only">Dietary availability</span>
            {merchant.dietaryAvailability.map((type) => (
              <span
                className={`food-marker food-marker--${type.toLocaleLowerCase().replace("_", "-")}`}
                key={type}
              >
                <span className="sr-only">
                  {type === "VEG" ? "Vegetarian available" : "Non-vegetarian available"}
                </span>
              </span>
            ))}
          </span>
        </div>
      </div>
    </>
  );

  return (
    <article className={`merchant-card${merchant.isOpen ? "" : " merchant-card--closed"}`}>
      <Link className="merchant-card-link" href={destination} aria-label={`View ${merchant.name}`}>
        {cardContent}
      </Link>
      <Link
        aria-label={`Add items from ${merchant.name} to cart`}
        className="merchant-card__cart-action"
        href={destination}
      >
        <span>Add to cart</span>
        <ArrowRightIcon />
      </Link>
    </article>
  );
}

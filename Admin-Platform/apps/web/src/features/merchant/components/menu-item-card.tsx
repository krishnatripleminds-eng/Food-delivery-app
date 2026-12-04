import { StarIcon } from "@/components/ui/icons";
import { RemoteImage } from "@/components/ui/remote-image";
import type { MenuItem } from "@/types/merchant-detail";

interface MenuItemCardProps {
  item: MenuItem;
  quantity: number;
  orderingDisabled: boolean;
  onAdd: (item: MenuItem) => void;
  onQuantityChange: (itemId: string, change: -1 | 1) => void;
}

function formatMoney(amountMinor: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);
}

export function MenuItemCard({
  item,
  quantity,
  orderingDisabled,
  onAdd,
  onQuantityChange,
}: MenuItemCardProps) {
  return (
    <article className={`menu-item-card${item.available ? "" : " menu-item-card--unavailable"}`}>
      <div className="menu-item-card__content">
        <div className="menu-item-card__title-row">
          <span
            className={`food-marker food-marker--${item.foodType.toLocaleLowerCase().replace("_", "-")}`}
            role="img"
            aria-label={item.foodType === "VEG" ? "Vegetarian" : "Non-vegetarian"}
          />
          {item.isPopular ? <span className="menu-popular-badge">Popular</span> : null}
        </div>
        <h3>{item.name}</h3>
        <p className="menu-item-card__price">{formatMoney(item.priceMinor)}</p>
        {item.rating ? (
          <p className="menu-item-card__rating">
            <StarIcon /> {item.rating.toFixed(1)}
          </p>
        ) : null}
        <p className="menu-item-card__description">{item.description}</p>
        {item.customizationGroups.length ? (
          <span className="menu-item-card__customizable">Customizable</span>
        ) : null}
        <div className="menu-item-card__action">
          {!item.available ? (
            <button disabled type="button">
              Unavailable
            </button>
          ) : orderingDisabled ? (
            <button disabled type="button">
              Currently closed
            </button>
          ) : item.customizationGroups.length ? (
            <button onClick={() => onAdd(item)} type="button">
              Customize
            </button>
          ) : quantity ? (
            <fieldset className="menu-quantity">
              <legend className="sr-only">{item.name} quantity</legend>
              <button
                aria-label={`Decrease ${item.name} quantity`}
                onClick={() => onQuantityChange(item.id, -1)}
                type="button"
              >
                −
              </button>
              <span aria-live="polite">{quantity}</span>
              <button
                aria-label={`Increase ${item.name} quantity`}
                onClick={() => onQuantityChange(item.id, 1)}
                type="button"
              >
                +
              </button>
            </fieldset>
          ) : (
            <button onClick={() => onAdd(item)} type="button">
              Add
            </button>
          )}
        </div>
      </div>
      <div className="menu-item-card__image">
        <RemoteImage
          alt={item.imageAlt}
          fill
          loading="eager"
          priority
          sizes="(max-width: 760px) 34vw, 190px"
          src={item.image}
        />
      </div>
    </article>
  );
}

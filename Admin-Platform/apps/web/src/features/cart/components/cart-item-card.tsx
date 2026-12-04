import { RemoteImage } from "@/components/ui/remote-image";
import { formatCartMoney } from "@/services/cart-service";
import type { CartItem } from "@/types/cart";

interface CartItemCardProps {
  item: CartItem;
  onEdit: (item: CartItem) => void;
  onQuantityChange: (itemId: string, quantity: number) => void;
  onRemove: (item: CartItem) => void;
}

export function CartItemCard({ item, onEdit, onQuantityChange, onRemove }: CartItemCardProps) {
  return (
    <li className="cart-item-card">
      <div className="cart-item-card__image">
        <RemoteImage alt={item.imageAlt} fill sizes="130px" src={item.image} />
      </div>
      <div className="cart-item-card__body">
        <div className="cart-item-card__title">
          <span
            aria-label={item.foodType === "VEG" ? "Vegetarian" : "Non-vegetarian"}
            className={`food-marker food-marker--${item.foodType.toLocaleLowerCase().replace("_", "-")}`}
            role="img"
          />
          <h2>{item.name}</h2>
        </div>
        {item.selectedCustomizations.length ? (
          <p className="cart-item-card__customizations">
            {item.selectedCustomizations.map((selection) => selection.optionName).join(" • ")}
          </p>
        ) : (
          <p className="cart-item-card__customizations">Standard preparation</p>
        )}
        <div className="cart-item-card__controls">
          <fieldset className="menu-quantity">
            <legend className="sr-only">{item.name} quantity</legend>
            <button
              aria-label={`Decrease ${item.name} quantity`}
              disabled={item.quantity === 1}
              onClick={() => onQuantityChange(item.id, item.quantity - 1)}
              type="button"
            >
              −
            </button>
            <span aria-live="polite">{item.quantity}</span>
            <button
              aria-label={`Increase ${item.name} quantity`}
              disabled={item.quantity === 20}
              onClick={() => onQuantityChange(item.id, item.quantity + 1)}
              type="button"
            >
              +
            </button>
          </fieldset>
          {item.selectedCustomizations.length ? (
            <button className="cart-text-action" onClick={() => onEdit(item)} type="button">
              Edit
            </button>
          ) : null}
          <button
            className="cart-text-action cart-text-action--danger"
            onClick={() => onRemove(item)}
            type="button"
          >
            Remove
          </button>
        </div>
      </div>
      <strong className="cart-item-card__price">{formatCartMoney(item.lineTotalMinor)}</strong>
    </li>
  );
}

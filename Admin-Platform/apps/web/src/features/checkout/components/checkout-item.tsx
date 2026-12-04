import { RemoteImage } from "@/components/ui/remote-image";
import { formatCartMoney } from "@/services/cart-service";
import type { CartItem } from "@/types/cart";

export function CheckoutItem({ item }: { item: CartItem }) {
  return (
    <li className="checkout-item">
      <div className="checkout-item__image">
        <RemoteImage alt={item.imageAlt} fill sizes="74px" src={item.image} />
      </div>
      <div>
        <span
          aria-label={item.foodType === "VEG" ? "Vegetarian" : "Non-vegetarian"}
          className={`food-marker food-marker--${item.foodType.toLocaleLowerCase().replace("_", "-")}`}
          role="img"
        />
        <h3>{item.name}</h3>
        <p>
          {item.selectedCustomizations.map((selection) => selection.optionName).join(" • ") ||
            "Standard preparation"}
        </p>
        <small>
          Qty {item.quantity} × {formatCartMoney(item.unitPriceMinor)}
        </small>
      </div>
      <strong>{formatCartMoney(item.lineTotalMinor)}</strong>
    </li>
  );
}

import { PlusIcon, StarIcon } from "@/components/ui/icons";
import { RemoteImage } from "@/components/ui/remote-image";
import { MerchantConflictDialog } from "@/features/cart/components/merchant-conflict-dialog";
import { createCartItem } from "@/services/cart-service";
import { useCart } from "@/state/cart-state";
import { useState } from "react";
import { toast } from "sonner";
import type { FoodItem, Merchant } from "@/types/discovery";
import type { CartItem } from "@/types/cart";

interface FoodCardProps {
  item: FoodItem;
  merchant?: Merchant;
}

function formatMoney(amountMinor: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);
}

function merchantForFood(item: FoodItem, merchant?: Merchant): Merchant {
  return merchant ?? {
    id: item.merchantId,
    name: item.merchantName,
    businessType: "RESTAURANT",
    image: item.image,
    imageAlt: item.imageAlt,
    rating: item.rating ?? 0,
    ratingCount: 0,
    cuisine: [],
    etaMinutes: { min: 25, max: 40 },
    deliveryFeeMinor: 0,
    isOpen: item.available,
    dietaryAvailability: [item.foodType],
    area: "Nearby",
    distanceKm: 0,
    priceLevel: 2,
  };
}

export function FoodCard({ item, merchant }: FoodCardProps) {
  const { cart, addItem, replaceWithItem } = useCart();
  const [pendingConflictItem, setPendingConflictItem] = useState<CartItem | null>(null);
  const [added, setAdded] = useState(false);
  const foodMerchant = merchantForFood(item, merchant);

  function addToCart() {
    if (!item.available) return;
    const menuItem = {
      id: item.id,
      merchantId: item.merchantId,
      categoryId: "popular-food",
      name: item.name,
      description: "",
      image: item.image,
      imageAlt: item.imageAlt,
      priceMinor: item.priceMinor,
      foodType: item.foodType,
      available: item.available,
      rating: item.rating,
      isPopular: true,
      customizationGroups: [],
    };
    const cartItem = createCartItem(menuItem, foodMerchant, 1, {});
    if (cart.merchantId && cart.merchantId !== cartItem.merchantId) {
      setPendingConflictItem(cartItem);
      return;
    }
    addItem(cartItem);
    setAdded(true);
    toast.success("Added to cart", {
      description: `${cartItem.name} · ${cartItem.merchantName}`,
    });
    globalThis.setTimeout(() => setAdded(false), 1400);
  }

  return (
    <>
      <article className={`food-card${item.available ? "" : " food-card--unavailable"}`}>
      <div className="food-card__media">
        <RemoteImage
          alt={item.imageAlt}
          fill
          sizes="(max-width: 700px) 70vw, (max-width: 1100px) 32vw, 20vw"
          src={item.image}
        />
        <span
          className={`food-marker food-marker--${item.foodType.toLocaleLowerCase().replace("_", "-")}`}
        >
          <span className="sr-only">
            {item.foodType === "VEG" ? "Vegetarian" : "Non-vegetarian"}
          </span>
        </span>
      </div>
      <div className="food-card__body">
        <p>{item.merchantName}</p>
        <h3>{item.name}</h3>
        <div className="food-card__meta">
          <strong>{formatMoney(item.priceMinor)}</strong>
          {item.rating ? (
            <span>
              <StarIcon />
              {item.rating.toFixed(1)}
            </span>
          ) : null}
        </div>
        <button className="food-card__action" disabled={!item.available} onClick={addToCart} type="button">
          {item.available ? (added ? "Added to cart" : "Add to cart") : "Unavailable"}
          <PlusIcon />
        </button>
      </div>
      </article>
      <MerchantConflictDialog
        currentMerchantName={cart.merchantName ?? "your current restaurant"}
        onCancel={() => setPendingConflictItem(null)}
        onReplace={(nextItem) => {
          replaceWithItem(nextItem);
          setPendingConflictItem(null);
          setAdded(true);
          toast.success("Cart updated", {
            description: `${nextItem.name} · ${nextItem.merchantName}`,
          });
          globalThis.setTimeout(() => setAdded(false), 1400);
        }}
        pendingItem={pendingConflictItem}
      />
    </>
  );
}

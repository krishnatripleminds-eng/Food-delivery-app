"use client";

import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  addCartItem,
  applyCartCoupon,
  calculateCartTotals,
  cartItemCount,
  emptyCart,
  removeCartItem,
  replaceCartWithItem,
  updateCartItemQuantity,
  updateCartLine,
} from "@/services/cart-service";
import type { AppliedCoupon, CartItem, CartState } from "@/types/cart";

const CART_STORAGE_KEY = "food-delivery-demo-cart-v1";

interface CartContextValue {
  cart: CartState;
  hydrated: boolean;
  itemCount: number;
  totals: ReturnType<typeof calculateCartTotals>;
  addItem: (item: CartItem) => "ADDED" | "CONFLICT";
  replaceWithItem: (item: CartItem) => void;
  restoreItem: (item: CartItem) => void;
  updateQuantity: (itemId: string, quantity: number) => void;
  updateItem: (item: CartItem) => void;
  removeItem: (itemId: string) => void;
  clearCart: () => void;
  applyCoupon: (coupon: AppliedCoupon) => void;
  removeCoupon: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function isStoredCart(value: unknown): value is CartState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<CartState>;
  return candidate.version === 1 && Array.isArray(candidate.items);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartState>(emptyCart);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = globalThis.localStorage.getItem(CART_STORAGE_KEY);
      const parsed: unknown = stored ? JSON.parse(stored) : null;
      if (isStoredCart(parsed)) setCart(parsed);
    } catch {
      globalThis.localStorage.removeItem(CART_STORAGE_KEY);
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    globalThis.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart, hydrated]);

  const addItem = useCallback(
    (item: CartItem) => {
      if (cart.merchantId && cart.merchantId !== item.merchantId) return "CONFLICT";
      setCart((current) => addCartItem(current, item).cart);
      return "ADDED";
    },
    [cart.merchantId],
  );

  const value = useMemo<CartContextValue>(() => {
    const totals = calculateCartTotals(cart);
    return {
      cart,
      hydrated,
      itemCount: cartItemCount(cart),
      totals,
      addItem,
      replaceWithItem: (item) => setCart(replaceCartWithItem(item)),
      restoreItem: (item) => setCart((current) => addCartItem(current, item).cart),
      updateQuantity: (itemId, quantity) =>
        setCart((current) => ({
          ...current,
          items: current.items.map((item) =>
            item.id === itemId ? updateCartItemQuantity(item, quantity) : item,
          ),
        })),
      updateItem: (item) => setCart((current) => updateCartLine(current, item)),
      removeItem: (itemId) => setCart((current) => removeCartItem(current, itemId)),
      clearCart: () => setCart(emptyCart),
      applyCoupon: (coupon) => setCart((current) => applyCartCoupon(current, coupon)),
      removeCoupon: () => setCart((current) => ({ ...current, coupon: null })),
    };
  }, [addItem, cart, hydrated]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const value = useContext(CartContext);
  if (!value) throw new Error("useCart must be used inside CartProvider");
  return value;
}

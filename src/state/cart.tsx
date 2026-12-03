import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type CartCustomization = { groupId: string; groupName: string; optionIds: string[]; optionNames: string[]; priceDeltaMinor: number };
export type CartItem = { id: string; menuItemId?: string; name: string; priceMinor: number; quantity: number; restaurantSlug: string; restaurantId: string; imageUrl?: string; customizations?: CartCustomization[]; notes?: string };
type PendingOrderCart = { orderId: string; items: CartItem[] };
type CartContextValue = { items: CartItem[]; count: number; totalMinor: number; isHydrated: boolean; hasPendingOrders: boolean; add: (item: Omit<CartItem, 'quantity'>) => void; remove: (id: string) => void; clear: () => void; markOrderPending: (orderId: string, items: CartItem[]) => void; completeOrder: (orderId: string) => void };
const CartContext = createContext<CartContextValue | null>(null);
const CART_STORAGE_KEY = 'mealora.cart';
const PENDING_ORDERS_STORAGE_KEY = 'mealora.pending-order-carts';

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [pendingOrders, setPendingOrders] = useState<PendingOrderCart[]>([]);
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    void Promise.all([AsyncStorage.getItem(CART_STORAGE_KEY), AsyncStorage.getItem(PENDING_ORDERS_STORAGE_KEY)]).then(([savedCart, savedPending]) => {
      if (savedCart) setItems(JSON.parse(savedCart) as CartItem[]);
      if (savedPending) setPendingOrders(JSON.parse(savedPending) as PendingOrderCart[]);
    }).catch(() => undefined).finally(() => setHydrated(true));
  }, []);
  useEffect(() => {
    if (hydrated) void AsyncStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items)).catch(() => undefined);
  }, [hydrated, items]);
  useEffect(() => {
    if (hydrated) void AsyncStorage.setItem(PENDING_ORDERS_STORAGE_KEY, JSON.stringify(pendingOrders)).catch(() => undefined);
  }, [hydrated, pendingOrders]);
  const value = useMemo<CartContextValue>(() => ({
    items,
    count: items.reduce((sum, item) => sum + item.quantity, 0),
    totalMinor: items.reduce((sum, item) => sum + item.priceMinor * item.quantity, 0),
    isHydrated: hydrated,
    hasPendingOrders: pendingOrders.length > 0,
    add: (item) => setItems((current) => { const found = current.find((entry) => entry.id === item.id); return found ? current.map((entry) => entry.id === item.id ? { ...entry, quantity: entry.quantity + 1 } : entry) : [...current, { ...item, quantity: 1 }]; }),
    remove: (id) => setItems((current) => current.flatMap((item) => item.id !== id ? [item] : item.quantity > 1 ? [{ ...item, quantity: item.quantity - 1 }] : [])),
    clear: () => setItems([]),
    markOrderPending: (orderId, orderedItems) => setPendingOrders((current) => [...current.filter((entry) => entry.orderId !== orderId), { orderId, items: orderedItems.map((item) => ({ ...item })) }]),
    completeOrder: (orderId) => {
      const pending = pendingOrders.find((entry) => entry.orderId === orderId);
      if (!pending) return;
      setItems((current) => current.flatMap((item) => {
        const orderedQuantity = pending.items.filter((ordered) => ordered.restaurantId === item.restaurantId && ordered.id === item.id).reduce((sum, ordered) => sum + ordered.quantity, 0);
        const remaining = item.quantity - orderedQuantity;
        return remaining > 0 ? [{ ...item, quantity: remaining }] : [];
      }));
      setPendingOrders((current) => current.filter((entry) => entry.orderId !== orderId));
    },
  }), [items, pendingOrders, hydrated]);
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() { const value = useContext(CartContext); if (!value) throw new Error('useCart must be used inside CartProvider'); return value; }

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
import { customerOrderApiService } from "@/services/customer-order-api-service";
import {
  DEMO_GUEST_ORDER_UPDATED_EVENT,
  cancelDemoGuestOrder,
  isDemoGuestOrder,
  syncDemoGuestOrder,
} from "@/services/demo-guest-order-service";
import { getOrderById, reorderCartForOrder, timelineForOrder } from "@/services/mock-order-service";
import { useAuthSession } from "@/state/auth-session";
import type { CartState } from "@/types/cart";
import type { CustomerOrder, OrderTimelineEvent } from "@/types/order";

interface OrderContextValue {
  orders: CustomerOrder[];
  loading: boolean;
  error: string;
  getOrder: (orderId: string) => CustomerOrder | null;
  getTimeline: (orderId: string) => OrderTimelineEvent[];
  cancelOrder: (orderId: string, reason: string) => Promise<CustomerOrder>;
  reorder: (orderId: string) => Promise<CartState>;
  refresh: () => Promise<void>;
}

const OrderContext = createContext<OrderContextValue | null>(null);

export function OrderProvider({ children }: { children: ReactNode }) {
  const session = useAuthSession();
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (session.status === "LOADING") {
      setLoading(true);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const guestOrder = await syncDemoGuestOrder();
      // The customer order API intentionally rejects partner/admin identities.
      // The shared provider is mounted for every signed-in role, so avoid
      // issuing a customer-only request for those sessions (which otherwise
      // surfaces a noisy 403 on checkout and admin/partner pages).
      if (session.status !== "SIGNED_IN" || session.role !== "CUSTOMER") {
        // Guest checkout is a local demo only. Keeping the generated order in
        // the shared provider lets its confirmation, detail, and tracking
        // pages remain connected without bypassing the protected order API.
        setOrders(guestOrder ? [guestOrder] : []);
        return;
      }
      const apiOrders = await customerOrderApiService.list();
      setOrders(
        guestOrder && !apiOrders.some((order) => order.id === guestOrder.id)
          ? [guestOrder, ...apiOrders]
          : apiOrders,
      );
    } catch {
      setError("Orders are temporarily unavailable. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [session.role, session.status]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    const syncDemoOrder = () => {
      void refresh();
    };
    window.addEventListener("storage", syncDemoOrder);
    window.addEventListener(DEMO_GUEST_ORDER_UPDATED_EVENT, syncDemoOrder);
    return () => {
      window.removeEventListener("storage", syncDemoOrder);
      window.removeEventListener(DEMO_GUEST_ORDER_UPDATED_EVENT, syncDemoOrder);
    };
  }, [refresh, session.role, session.status]);

  const getOrder = useCallback((orderId: string) => getOrderById(orders, orderId), [orders]);

  const value = useMemo<OrderContextValue>(
    () => ({
      orders,
      loading,
      error,
      getOrder,
      getTimeline: (orderId) => {
        const order = getOrder(orderId);
        return order
          ? timelineForOrder(order, [
              "PLACED",
              "ACCEPTED",
              "PREPARING",
              "READY_FOR_PICKUP",
              "ASSIGNED",
              "PICKED_UP",
              "OUT_FOR_DELIVERY",
              "DELIVERED",
            ])
          : [];
      },
      cancelOrder: async (orderId, reason) => {
        const order = getOrder(orderId);
        if (!order) throw new Error("Order not found.");
        if (isDemoGuestOrder(order)) {
          const cancelled = cancelDemoGuestOrder(order.orderNumber, reason);
          if (!cancelled) throw new Error("This demo order could not be cancelled.");
          setOrders((current) =>
            current.map((candidate) => (candidate.id === order.id ? cancelled : candidate)),
          );
          return cancelled;
        }
        const cancelled = await customerOrderApiService.cancel(order.id, reason);
        setOrders((current) =>
          current.map((candidate) => (candidate.id === order.id ? cancelled : candidate)),
        );
        return cancelled;
      },
      reorder: async (orderId) => {
        const order = getOrder(orderId);
        if (!order) throw new Error("Order not found.");
        return reorderCartForOrder(order);
      },
      refresh,
    }),
    [error, getOrder, loading, orders, refresh],
  );

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrders() {
  const value = useContext(OrderContext);
  if (!value) throw new Error("useOrders must be used inside OrderProvider");
  return value;
}

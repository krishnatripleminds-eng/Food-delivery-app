import type { Metadata } from "next";
import { OrdersPage } from "@/features/orders/orders-page";

export const metadata: Metadata = { title: "Your orders | Mealora" };

export default function CustomerOrdersRoute() {
  return <OrdersPage />;
}

import type { Metadata } from "next";
import { OrderDetailPage } from "@/features/orders/order-detail-page";

export const metadata: Metadata = { title: "Order details | Mealora" };

export default async function CustomerOrderDetailRoute({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return <OrderDetailPage orderId={orderId} />;
}

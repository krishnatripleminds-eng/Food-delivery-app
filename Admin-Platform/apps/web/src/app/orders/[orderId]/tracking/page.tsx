import type { Metadata } from "next";
import { OrderTrackingPage } from "@/features/orders/order-tracking-page";

export const metadata: Metadata = { title: "Track order | Mealora" };

export default async function CustomerOrderTrackingRoute({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return <OrderTrackingPage orderId={orderId} />;
}

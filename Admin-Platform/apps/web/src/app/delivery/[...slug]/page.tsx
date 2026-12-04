import { DeliveryPortalPage, type DeliverySection } from "@/features/delivery/delivery-portal-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Delivery Partner dashboard",
  description: "Manage your deliveries and earnings.",
};

const routeMap: Record<string, DeliverySection> = {
  requests: "requests",
  active: "active",
  location: "location",
  history: "history",
  reviews: "reviews",
  earnings: "earnings",
  profile: "profile",
  documents: "documents",
};

export default async function DeliveryRoute({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  return <DeliveryPortalPage section={routeMap[slug.join("/")] ?? "dashboard"} />;
}

import { RestaurantPartnerPlatformPage } from "@/features/partner/partner-platform-page";
import type { PartnerSection } from "@/services/partner-api-service";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Partner dashboard",
  description: "Manage your restaurant operations.",
};

const routeMap: Record<string, PartnerSection> = {
  onboarding: "onboarding",
  delivery: "delivery",
  profile: "profile",
  locations: "locations",
  "service-zones": "service-zones",
  menu: "menu",
  catalog: "catalog",
  "menu/categories": "categories",
  "menu/items": "items",
  orders: "orders",
  "orders/delivered": "delivered-orders",
  reviews: "reviews",
  offers: "offers",
  staff: "staff",
  sales: "sales",
  earnings: "earnings",
  documents: "documents",
  compliance: "compliance",
  settings: "settings",
};

export default async function PartnerRoute({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const key = slug.join("/");
  const isOrderDetail = key.startsWith("orders/") && key !== "orders/delivered";
  return (
    <RestaurantPartnerPlatformPage
      orderId={isOrderDetail ? slug[1] : undefined}
      section={isOrderDetail ? "order-detail" : (routeMap[key] ?? "dashboard")}
    />
  );
}

import { AdminPortalPage, type AdminSection } from "@/features/admin/admin-portal-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Admin dashboard",
  description: "Platform administration and management.",
};

const routeMap: Record<string, AdminSection> = {
  approvals: "approvals",
  "management/restaurant": "restaurant-management",
  "management/delivery-partner": "delivery-management",
  "management/customer": "customer-management",
  "apps/customer": "customer-app",
  "apps/restaurant": "restaurant-app",
  "apps/delivery": "delivery-app",
  configuration: "configuration",
  categories: "categories",
  "service-zones": "service-zones",
  fees: "fees",
  finance: "finance",
  "finance/settlements": "settlements",
  delivery: "delivery",
  orders: "orders",
  taxes: "taxes",
  offers: "offers",
  "feature-flags": "feature-flags",
  notifications: "notifications",
  integrations: "integrations",
  "platform-health": "platform-health",
  audit: "audit",
  security: "security",
  content: "content",
  reviews: "reviews",
  reports: "reports",
  releases: "releases",
};

export default async function AdminRoute({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  return <AdminPortalPage section={routeMap[slug.join("/")] ?? "dashboard"} />;
}

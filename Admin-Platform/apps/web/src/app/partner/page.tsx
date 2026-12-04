import { RestaurantPartnerPlatformPage } from "@/features/partner/partner-platform-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Partner dashboard",
  description: "Manage your restaurant operations.",
};

export default function PartnerDashboardRoute() {
  return <RestaurantPartnerPlatformPage section="dashboard" />;
}

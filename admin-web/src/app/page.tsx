import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { LandingPage } from "@/features/discovery/landing-page";

export default async function HomePage() {
  const host = (await headers()).get("host")?.toLowerCase() ?? "";
  const isAdminHost =
    host.includes("mealora-admin") ||
    host.startsWith("admin.") ||
    host.includes("-admin.");

  if (isAdminHost) redirect("/login?role=admin");

  return <LandingPage />;
}

import { WorkerPortalPage, type WorkerSection } from "@/features/worker/worker-portal-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Worker dashboard",
  description: "Manage your tasks and shifts.",
};

const routeMap: Record<string, WorkerSection> = {
  orders: "orders",
  tasks: "tasks",
  profile: "profile",
};

export default async function WorkerRoute({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  const key = slug.join("/");
  return (
    <WorkerPortalPage
      section={key === "orders/DEMO-10484" ? "order-detail" : (routeMap[key] ?? "dashboard")}
    />
  );
}

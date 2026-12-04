import { WorkerPortalPage } from "@/features/worker/worker-portal-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Worker dashboard",
  description: "Manage your tasks and shifts.",
};

export default function WorkerFoundationRoute() {
  return <WorkerPortalPage section="dashboard" />;
}

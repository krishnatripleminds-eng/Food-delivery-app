import { CustomerAccountPage } from "@/features/account/customer-account-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your account",
  description: "Manage your account, orders, addresses, and preferences.",
};

export default function AccountPage() {
  return <CustomerAccountPage section="overview" />;
}

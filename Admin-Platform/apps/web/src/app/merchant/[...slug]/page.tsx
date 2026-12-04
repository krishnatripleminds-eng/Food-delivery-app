import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Partner dashboard",
  description: "Manage your restaurant operations.",
};

export default async function MerchantRoute({ params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params;
  redirect(`/partner/${slug.map(encodeURIComponent).join("/")}`);
}

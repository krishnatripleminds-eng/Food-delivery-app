import { CartPage } from "@/features/cart/cart-page";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your cart",
  description: "Review and manage your cart before checkout.",
};

export default function CustomerCartRoute() {
  return <CartPage />;
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AuthSessionProvider } from "@/state/auth-session";
import { CartProvider } from "@/state/cart-state";
import { CheckoutProvider } from "@/state/checkout-state";
import { CustomerLocationProvider } from "@/state/customer-location";
import { OrderProvider } from "@/state/order-state";
import { QueryProvider } from "@/state/query-provider";
import { ToastProvider } from "@/state/toast-provider";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Mealora | Find food near you",
    template: "%s | Mealora",
  },
  description:
    "Discover nearby restaurants and hotel kitchens, compare clear delivery details and find food for every mood.",
  openGraph: {
    title: "Mealora | Find food near you",
    description:
      "Discover nearby restaurants and hotel kitchens, compare clear delivery details and find food for every mood.",
    type: "website",
    locale: "en_IN",
    siteName: "Mealora",
  },
  twitter: {
    card: "summary_large_image",
    title: "Mealora | Find food near you",
    description:
      "Discover nearby restaurants and hotel kitchens, compare clear delivery details and find food for every mood.",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: "/mealora-logo.png",
    shortcut: "/mealora-logo.png",
    apple: "/mealora-logo.png",
  },
  manifest: "/manifest.json",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html data-scroll-behavior="smooth" lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      </head>
      <body>
        <QueryProvider>
          <CartProvider>
            <AuthSessionProvider>
              <CheckoutProvider>
                <OrderProvider>
                  <CustomerLocationProvider>
                    <ToastProvider>{children}</ToastProvider>
                  </CustomerLocationProvider>
                </OrderProvider>
              </CheckoutProvider>
            </AuthSessionProvider>
          </CartProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

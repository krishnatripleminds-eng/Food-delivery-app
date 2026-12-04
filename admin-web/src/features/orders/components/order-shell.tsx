"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Footer } from "@/features/discovery/components/footer";
import { Header } from "@/features/discovery/components/header";
import type { DietaryFilter } from "@/types/discovery";

export function OrderShell({
  children,
  className = "orders-shell",
}: {
  children: ReactNode;
  className?: string;
}) {
  const router = useRouter();
  const [location, setLocation] = useState("Indiranagar, Bengaluru");
  const [query, setQuery] = useState("");
  const [dietary, setDietary] = useState<DietaryFilter>("ALL");
  return (
    <div className={className} id="top">
      <Header
        dietary={dietary}
        homeHref="/"
        location={location}
        onDietaryChange={setDietary}
        onLocationChange={setLocation}
        onQueryChange={setQuery}
        onSearchSubmit={() =>
          router.push(
            query.trim() ? `/discover?query=${encodeURIComponent(query.trim())}` : "/discover",
          )
        }
        query={query}
      />
      {children}
      <Footer />
    </div>
  );
}

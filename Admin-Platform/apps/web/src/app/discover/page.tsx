import { DiscoveryPage } from "@/features/discovery/discovery-page";
import { parseDiscoveryQuery } from "@/features/discovery/discovery-query";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Discover restaurants",
  description: "Browse restaurants and hotel kitchens near you. Filter by cuisine, dietary preference, and delivery options.",
};

interface DiscoverRouteProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function DiscoverRoute({ searchParams }: DiscoverRouteProps) {
  const initialState = parseDiscoveryQuery(await searchParams);
  return <DiscoveryPage initialState={initialState} />;
}

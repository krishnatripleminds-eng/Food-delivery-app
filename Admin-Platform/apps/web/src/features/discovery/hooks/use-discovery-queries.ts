"use client";

import { useQuery } from "@tanstack/react-query";
import { marketplaceDiscoveryService } from "@/services/marketplace-discovery-service";
import { queryKeys } from "@/services/query-keys";
import type { DiscoveryQueryState } from "@/types/discovery";

export function useDiscoveryPageData() {
  return useQuery({
    queryKey: queryKeys.discovery.pageData(),
    queryFn: () => marketplaceDiscoveryService.getDiscoveryData(),
  });
}

export function useDiscoveryMerchants(filters: DiscoveryQueryState) {
  return useQuery({
    queryKey: queryKeys.discovery.restaurants(filters as unknown as Record<string, unknown>),
    queryFn: () => marketplaceDiscoveryService.searchMerchants(filters),
  });
}

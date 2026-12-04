import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { REVIEW_UPDATED_EVENT, reviewApiService } from "@/services/review-api-service";

export function usePartnerReviews() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["partner", "reviews"],
    queryFn: reviewApiService.listForPartner,
    staleTime: 5_000,
    refetchInterval: 5_000,
    refetchOnWindowFocus: true,
  });

  useEffect(() => {
    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: ["partner", "reviews"] });
    };
    window.addEventListener(REVIEW_UPDATED_EVENT, refresh);
    return () => window.removeEventListener(REVIEW_UPDATED_EVENT, refresh);
  }, [queryClient]);

  return query;
}

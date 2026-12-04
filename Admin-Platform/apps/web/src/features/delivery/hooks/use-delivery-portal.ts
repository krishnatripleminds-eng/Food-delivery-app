"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deliveryApiService } from "@/services/delivery-api-service";
import { queryKeys } from "@/services/query-keys";

export function useDeliveryRequests(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.delivery.requests(),
    queryFn: () => deliveryApiService.requests(),
    enabled,
    refetchInterval: enabled ? 5000 : false,
  });
}

export function useDeliveryProfile(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.delivery.profile(),
    queryFn: () => deliveryApiService.profile(),
    enabled,
    staleTime: 30_000,
  });
}

export function useActiveDelivery(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.delivery.active(),
    queryFn: () => deliveryApiService.active(),
    enabled,
    refetchInterval: enabled ? 5000 : false,
  });
}

export function useDeliveryHistory(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.delivery.history(),
    queryFn: () => deliveryApiService.history(),
    enabled,
  });
}

export function useDeliveryNotifications(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.delivery.notifications(),
    queryFn: () => deliveryApiService.notifications(),
    enabled,
    refetchInterval: enabled ? 5000 : false,
  });
}

export function useDeliveryAssignmentAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      assignmentId,
      action,
    }: {
      assignmentId: string;
      action: "accept" | "reject" | "confirm-pickup" | "start-delivery" | "complete";
    }) => deliveryApiService.action(assignmentId, action),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.delivery.all });
    },
  });
}

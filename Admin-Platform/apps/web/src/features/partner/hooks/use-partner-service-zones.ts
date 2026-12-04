"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/services/query-keys";
import { partnerApiService } from "@/services/partner-api-service";

export function usePartnerAccount(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.partner.account(),
    queryFn: () => partnerApiService.me(),
    enabled,
    retry: false,
  });
}

export function usePartnerServiceZones() {
  return useQuery({
    queryKey: queryKeys.partner.serviceZones(),
    queryFn: () => partnerApiService.serviceZones(),
  });
}

export function usePartnerOrders() {
  return useQuery({
    queryKey: queryKeys.partner.orders(),
    queryFn: () => partnerApiService.orders(),
  });
}

export function usePartnerOrder(orderId: string) {
  return useQuery({
    queryKey: queryKeys.partner.order(orderId),
    queryFn: () => partnerApiService.order(orderId),
    enabled: Boolean(orderId),
  });
}

export function useTransitionPartnerOrder(orderNumber: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: "accept" | "reject" | "start-preparing" | "mark-ready") =>
      partnerApiService.transitionOrder(orderNumber, action),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.partner.orders() });
    },
  });
}

export function useAssignDeliveryPartner(orderNumber: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deliveryPartnerId: string) => partnerApiService.assignDelivery(orderNumber, deliveryPartnerId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.partner.orders() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.partner.order(orderNumber) });
    },
  });
}

export function useSavePartnerDeliveryRadius(restaurantId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deliveryRadiusKm: number) =>
      partnerApiService.updateRestaurant(restaurantId, { deliveryRadiusKm }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.partner.account() });
      void queryClient.invalidateQueries({ queryKey: queryKeys.partner.serviceZones() });
    },
  });
}

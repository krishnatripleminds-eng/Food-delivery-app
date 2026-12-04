import { BadRequestException, ConflictException } from "@nestjs/common";
import type { MenuCustomizationGroup } from "../restaurants/restaurant.customizations";
import type {
  OrderCustomizationSnapshot,
  PlaceOrderSelectionInput,
  RestaurantOrderStatus,
} from "./order.types";

const transitions: Record<RestaurantOrderStatus, readonly RestaurantOrderStatus[]> = {
  PLACED: ["ACCEPTED", "REJECTED", "CANCELLED"],
  ACCEPTED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY_FOR_PICKUP", "CANCELLED"],
  READY_FOR_PICKUP: ["ASSIGNED"],
  ASSIGNED: ["PICKED_UP"],
  PICKED_UP: ["OUT_FOR_DELIVERY"],
  OUT_FOR_DELIVERY: ["DELIVERED"],
  DELIVERED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function assertOrderTransition(from: RestaurantOrderStatus, to: RestaurantOrderStatus) {
  if (!transitions[from].includes(to)) {
    throw new ConflictException(`Order cannot move from ${from} to ${to}.`);
  }
}

export function validateOrderCustomizations(
  groups: MenuCustomizationGroup[],
  selections: PlaceOrderSelectionInput[],
): OrderCustomizationSnapshot[] {
  const publicGroups = groups
    .filter((group) => group.publicationStatus === "PUBLISHED")
    .map((group) => ({
      ...group,
      options: group.options.filter(
        (option) => option.publicationStatus === "PUBLISHED" && option.available,
      ),
    }));
  const selectionsByGroup = new Map<string, string[]>();
  for (const selection of selections) {
    if (selectionsByGroup.has(selection.groupId)) {
      throw new BadRequestException("Each customization group may be supplied once.");
    }
    selectionsByGroup.set(selection.groupId, [...new Set(selection.optionIds)]);
  }
  for (const groupId of selectionsByGroup.keys()) {
    if (!publicGroups.some((group) => group.id === groupId)) {
      throw new BadRequestException("A selected customization group is unavailable.");
    }
  }
  return publicGroups.flatMap((group) => {
    const optionIds = selectionsByGroup.get(group.id) ?? [];
    const minimum = group.required ? Math.max(1, group.minimumSelections) : group.minimumSelections;
    const maximum = group.selectionType === "SINGLE" ? 1 : group.maximumSelections;
    if (optionIds.length < minimum || optionIds.length > maximum) {
      throw new BadRequestException(`Choose ${minimum} to ${maximum} option(s) for ${group.name}.`);
    }
    return optionIds.map((optionId) => {
      const option = group.options.find((candidate) => candidate.id === optionId);
      if (!option) {
        throw new BadRequestException(`A selected ${group.name} option is unavailable.`);
      }
      return {
        groupId: group.id,
        groupName: group.name,
        optionId: option.id,
        optionName: option.name,
        priceDeltaMinor: option.priceDeltaMinor,
      };
    });
  });
}

export function orderEventType(status: RestaurantOrderStatus) {
  return status === "READY_FOR_PICKUP" ? "ORDER_READY_FOR_PICKUP" : `ORDER_${status}`;
}

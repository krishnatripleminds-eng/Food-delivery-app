import { ConflictException } from "@nestjs/common";
import type { DeliveryAction, DeliveryAssignmentStatus } from "./delivery.types";

const actionTransitions: Record<
  Exclude<DeliveryAction, "accept" | "reject">,
  { from: DeliveryAssignmentStatus; to: DeliveryAssignmentStatus; orderStatus: string }
> = {
  "confirm-pickup": { from: "ASSIGNED", to: "PICKED_UP", orderStatus: "PICKED_UP" },
  "start-delivery": {
    from: "PICKED_UP",
    to: "OUT_FOR_DELIVERY",
    orderStatus: "OUT_FOR_DELIVERY",
  },
  complete: { from: "OUT_FOR_DELIVERY", to: "DELIVERED", orderStatus: "DELIVERED" },
};

export function deliveryTransition(action: Exclude<DeliveryAction, "accept" | "reject">) {
  return actionTransitions[action];
}

export function assertDeliveryTransition(
  current: DeliveryAssignmentStatus,
  action: Exclude<DeliveryAction, "accept" | "reject">,
) {
  const transition = deliveryTransition(action);
  if (current !== transition.from) {
    throw new ConflictException(`Delivery cannot perform ${action} from ${current}.`);
  }
  return transition;
}

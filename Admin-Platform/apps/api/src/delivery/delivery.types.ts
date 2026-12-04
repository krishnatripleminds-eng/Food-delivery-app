export type DeliveryAssignmentStatus =
  | "AVAILABLE"
  | "ASSIGNED"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED";

export type DeliveryAction = "accept" | "reject" | "confirm-pickup" | "start-delivery" | "complete";

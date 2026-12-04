import type { RestaurantRow } from "./restaurant.types";

export function isRestaurantPubliclyVisible(
  restaurant: Pick<RestaurantRow, "approvalStatus" | "publicationStatus">,
) {
  return restaurant.approvalStatus === "APPROVED" && restaurant.publicationStatus === "PUBLISHED";
}

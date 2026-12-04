import { describe, expect, it } from "vitest";
import { isRestaurantPubliclyVisible } from "./restaurant.visibility";

describe("customer restaurant visibility", () => {
  it.each(["DRAFT", "SUBMITTED", "UNDER_REVIEW", "REJECTED", "SUSPENDED"] as const)(
    "hides %s restaurants",
    (approvalStatus) => {
      expect(isRestaurantPubliclyVisible({ approvalStatus, publicationStatus: "PUBLISHED" })).toBe(
        false,
      );
    },
  );

  it.each(["UNPUBLISHED", "UNPUBLISHED_BY_PARTNER", "UNPUBLISHED_BY_PLATFORM"] as const)(
    "hides restaurants with %s publication state",
    (publicationStatus) => {
      expect(isRestaurantPubliclyVisible({ approvalStatus: "APPROVED", publicationStatus })).toBe(
        false,
      );
    },
  );

  it("shows only an approved and published restaurant", () => {
    expect(
      isRestaurantPubliclyVisible({
        approvalStatus: "APPROVED",
        publicationStatus: "PUBLISHED",
      }),
    ).toBe(true);
  });
});

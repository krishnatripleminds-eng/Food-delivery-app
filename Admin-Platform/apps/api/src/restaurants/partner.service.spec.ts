import { BadRequestException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import { PartnerService } from "./partner.service";
import type { RestaurantRepository } from "./restaurant.repository";
import type { RestaurantRow } from "./restaurant.types";

const approvedRestaurant: RestaurantRow = {
  id: "restaurant-1",
  merchantId: "merchant-1",
  businessType: "RESTAURANT",
  displayName: "Spice Garden",
  description: null,
  slug: "spice-garden",
  logoUrl: null,
  coverImageUrl: null,
  cuisines: [],
  publicPhone: null,
  businessHours: null,
  minimumOrderMinor: 0,
  deliveryEtaMin: null,
  deliveryEtaMax: null,
  deliveryFeeMinor: 0,
  approvalStatus: "APPROVED",
  publicationStatus: "UNPUBLISHED",
  operationalStatus: "CLOSED",
  createdAt: "2026-10-06T00:00:00.000Z",
  updatedAt: "2026-10-06T00:00:00.000Z",
};

function service(repository: Partial<RestaurantRepository>) {
  return new PartnerService(repository as RestaurantRepository);
}

describe("PartnerService ownership and publication", () => {
  it("returns not found instead of exposing another partner's restaurant", async () => {
    const partners = service({ findOwnedRestaurant: vi.fn().mockResolvedValue(null) });
    await expect(partners.restaurant("wrong-user", "restaurant-1")).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it("does not allow a partner to self-approve", async () => {
    const partners = service({
      findOwnedRestaurant: vi.fn().mockResolvedValue(approvedRestaurant),
    });
    await expect(
      partners.updateRestaurant("user-1", "restaurant-1", { approvalStatus: "APPROVED" }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("does not publish a restaurant before Admin approval", async () => {
    const partners = service({
      findOwnedRestaurant: vi.fn().mockResolvedValue({
        ...approvedRestaurant,
        approvalStatus: "UNDER_REVIEW",
      }),
    });
    await expect(
      partners.updateRestaurant("user-1", "restaurant-1", { publicationStatus: "PUBLISHED" }),
    ).rejects.toThrow("Only an Admin-approved restaurant can be published.");
  });

  it("publishes an approved owned restaurant through the audited repository path", async () => {
    const updateOwnedRestaurant = vi.fn().mockResolvedValue({
      ...approvedRestaurant,
      publicationStatus: "PUBLISHED",
    });
    const partners = service({
      findOwnedRestaurant: vi.fn().mockResolvedValue(approvedRestaurant),
      updateOwnedRestaurant,
    });
    await expect(
      partners.updateRestaurant("user-1", "restaurant-1", { publicationStatus: "PUBLISHED" }),
    ).resolves.toMatchObject({ publicationStatus: "PUBLISHED" });
    expect(updateOwnedRestaurant).toHaveBeenCalledWith(
      "user-1",
      "restaurant-1",
      { publicationStatus: "PUBLISHED" },
      "RESTAURANT_PUBLISHED",
    );
  });

  it("submits a draft for Admin review without allowing self-approval", async () => {
    const draft = { ...approvedRestaurant, approvalStatus: "DRAFT" as const };
    const updateOwnedRestaurant = vi.fn().mockResolvedValue({
      ...draft,
      approvalStatus: "SUBMITTED",
    });
    const partners = service({
      findOwnedRestaurant: vi.fn().mockResolvedValue(draft),
      updateOwnedRestaurant,
    });
    await expect(partners.submitRestaurant("user-1", "restaurant-1")).resolves.toMatchObject({
      approvalStatus: "SUBMITTED",
    });
    expect(updateOwnedRestaurant).toHaveBeenCalledWith(
      "user-1",
      "restaurant-1",
      { approvalStatus: "SUBMITTED", publicationStatus: "UNPUBLISHED" },
      "RESTAURANT_SUBMITTED_FOR_REVIEW",
    );
  });

  it("persists category rename and integer display order through the owned path", async () => {
    const updateOwnedCategory = vi.fn().mockResolvedValue({
      id: "category-1",
      restaurantId: "restaurant-1",
      name: "Main Course",
      displayOrder: 2,
    });
    const partners = service({ updateOwnedCategory });
    await partners.updateCategory("user-1", "category-1", {
      name: "Main Course",
      displayOrder: 2,
    });
    expect(updateOwnedCategory).toHaveBeenCalledWith(
      "user-1",
      "category-1",
      { name: "Main Course", displayOrder: 2 },
      "MENU_CATEGORY_CHANGED",
    );
  });

  it("persists authoritative item edits including price, diet, state, order, and customizations", async () => {
    const updateOwnedMenuItem = vi.fn().mockResolvedValue({
      id: "item-1",
      restaurantId: "restaurant-1",
    });
    const partners = service({ updateOwnedMenuItem });
    const customizationOptions = [
      {
        id: "spice",
        name: "Spice level",
        selectionType: "SINGLE",
        required: true,
        minimumSelections: 1,
        maximumSelections: 1,
        publicationStatus: "PUBLISHED",
        options: [
          {
            id: "mild",
            name: "Mild",
            priceDeltaMinor: 0,
            available: true,
            publicationStatus: "PUBLISHED",
          },
        ],
      },
    ];
    await partners.updateItem("user-1", "item-1", {
      name: "Paneer Bowl",
      priceMinor: 39900,
      dietaryType: "VEG",
      availability: "AVAILABLE",
      publicationStatus: "PUBLISHED",
      displayOrder: 3,
      customizationOptions,
    });
    expect(updateOwnedMenuItem).toHaveBeenCalledWith(
      "user-1",
      "item-1",
      {
        name: "Paneer Bowl",
        priceMinor: 39900,
        dietaryType: "VEG",
        availability: "AVAILABLE",
        publicationStatus: "PUBLISHED",
        displayOrder: 3,
        customizationOptions,
      },
      "MENU_ITEM_PUBLISHED",
    );
  });

  it("rejects malformed customization data before persistence", async () => {
    const partners = service({ updateOwnedMenuItem: vi.fn() });
    await expect(
      partners.updateItem("user-1", "item-1", {
        customizationOptions: [{ name: "Legacy", values: ["One"] }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

import { describe, expect, it } from "vitest";
import { toPartnerMenu, toPublicMenu, toPublicRestaurant } from "./restaurant.mapper";
import type { MenuCategoryRow, MenuItemRow, RestaurantRow } from "./restaurant.types";

const restaurant: RestaurantRow & { ownerEmail: string; bankAccount: string } = {
  id: "restaurant-1",
  merchantId: "merchant-private-id",
  businessType: "RESTAURANT",
  displayName: "Spice Garden",
  description: "Regional food",
  slug: "spice-garden",
  logoUrl: null,
  coverImageUrl: null,
  cuisines: ["Indian"],
  publicPhone: "+91 9000000000",
  businessHours: { monday: "11:00-22:00" },
  minimumOrderMinor: 20000,
  deliveryEtaMin: 25,
  deliveryEtaMax: 35,
  deliveryFeeMinor: 4000,
  approvalStatus: "APPROVED",
  publicationStatus: "PUBLISHED",
  operationalStatus: "OPEN",
  createdAt: "2026-10-06T00:00:00.000Z",
  updatedAt: "2026-10-06T00:00:00.000Z",
  location: {
    id: "location-1",
    addressLine1: "12 Market Road",
    addressLine2: null,
    locality: "Central",
    city: "Bengaluru",
    region: "Karnataka",
    postalCode: "560001",
    countryCode: "IN",
    latitude: "12.971600",
    longitude: "77.594600",
    placeId: null,
    isPrimary: true,
  },
  ownerEmail: "owner@example.test",
  bankAccount: "private-account",
};

const categories: MenuCategoryRow[] = [
  {
    id: "published-category",
    menuId: "menu-1",
    name: "Mains",
    description: null,
    displayOrder: 1,
    publicationStatus: "PUBLISHED",
    createdAt: "2026-10-06T00:00:00.000Z",
    updatedAt: "2026-10-06T00:00:00.000Z",
  },
  {
    id: "draft-category",
    menuId: "menu-1",
    name: "Secret drafts",
    description: null,
    displayOrder: 2,
    publicationStatus: "DRAFT",
    createdAt: "2026-10-06T00:00:00.000Z",
    updatedAt: "2026-10-06T00:00:00.000Z",
  },
];

const items: MenuItemRow[] = [
  {
    id: "available-item",
    categoryId: "published-category",
    name: "Available curry",
    description: null,
    imageUrl: null,
    priceMinor: 24900,
    currency: "INR",
    dietaryType: "VEG",
    customizationOptions: [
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
            privateNote: "never public",
          },
          {
            id: "draft",
            name: "Draft heat",
            priceDeltaMinor: 1000,
            available: true,
            publicationStatus: "DRAFT",
          },
        ],
      },
    ],
    availability: "AVAILABLE",
    publicationStatus: "PUBLISHED",
    displayOrder: 1,
    createdAt: "2026-10-06T00:00:00.000Z",
    updatedAt: "2026-10-06T00:00:00.000Z",
  },
  {
    id: "unavailable-item",
    categoryId: "published-category",
    name: "Visible but unavailable",
    description: null,
    imageUrl: null,
    priceMinor: 19900,
    currency: "INR",
    dietaryType: "VEG",
    customizationOptions: null,
    availability: "UNAVAILABLE",
    publicationStatus: "PUBLISHED",
    displayOrder: 2,
    createdAt: "2026-10-06T00:00:00.000Z",
    updatedAt: "2026-10-06T00:00:00.000Z",
  },
  {
    id: "draft-item",
    categoryId: "published-category",
    name: "Draft item",
    description: null,
    imageUrl: null,
    priceMinor: 9900,
    currency: "INR",
    dietaryType: "VEG",
    customizationOptions: null,
    availability: "AVAILABLE",
    publicationStatus: "DRAFT",
    displayOrder: 3,
    createdAt: "2026-10-06T00:00:00.000Z",
    updatedAt: "2026-10-06T00:00:00.000Z",
  },
];

describe("restaurant projections", () => {
  it("returns a data-minimized public restaurant DTO", () => {
    const projected = toPublicRestaurant(restaurant);
    expect(projected).toMatchObject({ slug: "spice-garden", city: "Bengaluru" });
    expect(projected).not.toHaveProperty("merchantId");
    expect(projected).not.toHaveProperty("approvalStatus");
    expect(projected).not.toHaveProperty("ownerEmail");
    expect(projected).not.toHaveProperty("bankAccount");
  });

  it("keeps private draft state in the partner menu", () => {
    const projected = toPartnerMenu(categories, items);
    expect(projected.categories).toHaveLength(2);
    expect(projected.categories[0]?.items).toHaveLength(3);
  });

  it("hides draft categories and items from the public menu", () => {
    const projected = toPublicMenu(categories, items);
    expect(projected.categories).toHaveLength(1);
    expect(projected.categories[0]?.items.map((item) => item.id)).toEqual([
      "available-item",
      "unavailable-item",
    ]);
  });

  it("preserves a published unavailable item as unavailable", () => {
    const projected = toPublicMenu(categories, items);
    expect(projected.categories[0]?.items[1]).toMatchObject({
      id: "unavailable-item",
      available: false,
    });
  });

  it("publishes only orderable customization fields and options", () => {
    const projected = toPublicMenu(categories, items);
    expect(projected.categories[0]?.items[0]?.customizationOptions).toEqual([
      {
        id: "spice",
        name: "Spice level",
        selectionType: "SINGLE",
        required: true,
        minimumSelections: 1,
        maximumSelections: 1,
        options: [{ id: "mild", name: "Mild", priceDeltaMinor: 0, available: true }],
      },
    ]);
  });
});

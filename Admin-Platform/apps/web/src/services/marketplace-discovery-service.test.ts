import { describe, expect, it } from "vitest";
import {
  restaurantFallbackImage,
  toCustomerCustomizationGroups,
} from "@/services/marketplace-discovery-service";
import { demoImages } from "@/lib/demo-images";

describe("public menu customization mapping", () => {
  it("provides deterministic cuisine-aware fallbacks for unusable restaurant imagery", () => {
    const first = restaurantFallbackImage({
      slug: "phase4-muxmeya2-live",
      cuisines: ["South Indian", "Healthy"],
      businessType: "RESTAURANT",
    });
    const second = restaurantFallbackImage({
      slug: "phase4-muxmfdfb-live",
      cuisines: ["South Indian", "Healthy"],
      businessType: "RESTAURANT",
    });

    expect(first).toMatch(/^https:\/\/images\.unsplash\.com\//);
    expect(second).toMatch(/^https:\/\/images\.unsplash\.com\//);
    expect([demoImages.pizza, demoImages.pizzaOven]).toContain(
      restaurantFallbackImage({
        slug: "stone-oven",
        cuisines: ["Pizza"],
        businessType: "RESTAURANT",
      }),
    );
    expect(restaurantFallbackImage({
      slug: "phase4-muxmeya2-live",
      cuisines: ["South Indian", "Healthy"],
      businessType: "RESTAURANT",
    })).toBe(first);
  });

  it("maps the validated public DTO into the existing customer customization model", () => {
    expect(
      toCustomerCustomizationGroups([
        {
          id: "spice",
          name: "Spice level",
          selectionType: "SINGLE",
          required: true,
          minimumSelections: 1,
          maximumSelections: 1,
          options: [{ id: "mild", name: "Mild", priceDeltaMinor: 0, available: true }],
        },
      ]),
    ).toEqual([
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

  it("accepts a missing customization payload as no customization", () => {
    expect(toCustomerCustomizationGroups(null)).toEqual([]);
    expect(toCustomerCustomizationGroups(undefined)).toEqual([]);
  });

  it("drops malformed groups and keeps valid available options", () => {
    expect(
      toCustomerCustomizationGroups([
        null,
        { id: "bad", options: null },
        {
          id: "size",
          name: "Size",
          selectionType: "SINGLE",
          required: true,
          minimumSelections: 1,
          maximumSelections: 1,
          options: [
            { id: "regular", name: "Regular", priceDeltaMinor: 0, available: true },
            { id: "large", name: "Large", priceDeltaMinor: "invalid", available: false },
          ],
        },
      ]),
    ).toEqual([
      {
        id: "size",
        name: "Size",
        selectionType: "SINGLE",
        required: true,
        minimumSelections: 1,
        maximumSelections: 1,
        options: [{ id: "regular", name: "Regular", priceDeltaMinor: 0, available: true }],
      },
    ]);
  });
});

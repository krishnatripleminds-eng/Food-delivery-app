import { describe, expect, it } from "vitest";
import { mockLandingDiscoveryData } from "@/data/mock/discovery";
import { merchantDetailHref } from "@/services/discovery-service";
import { mockDiscoveryService } from "@/services/mock-discovery-service";

describe("mock marketplace discovery", () => {
  it("preserves the approved landing-page dataset", async () => {
    const landing = await mockDiscoveryService.getLandingData();
    expect(landing.merchants).toHaveLength(12);
    expect(landing.popularFood.length).toBeGreaterThanOrEqual(20);
    expect(landing.categories.length).toBeGreaterThanOrEqual(10);
    expect(landing.offers.length).toBeGreaterThanOrEqual(6);
    expect(landing.merchants.map((merchant) => merchant.id)).toEqual(
      mockLandingDiscoveryData.merchants.map((merchant) => merchant.id),
    );
  });

  it("searches by merchant name", async () => {
    const results = await mockDiscoveryService.searchMerchants({ query: "Spice Garden" });
    expect(results.map((merchant) => merchant.name)).toEqual(["The Spice Garden"]);
  });

  it("searches by cuisine", async () => {
    const results = await mockDiscoveryService.searchMerchants({ query: "Chinese" });
    expect(results.map((merchant) => merchant.name)).toEqual(
      expect.arrayContaining(["The Dumpling Room", "Noodle District"]),
    );
  });

  it("searches by food item name", async () => {
    const results = await mockDiscoveryService.searchMerchants({ query: "Ghee Podi Dosa" });
    expect(results.map((merchant) => merchant.name)).toEqual(["Dosa Works"]);
  });

  it("searches by selected category", async () => {
    const results = await mockDiscoveryService.searchMerchants({ category: "biryani" });
    expect(results.map((merchant) => merchant.name)).toContain("The Spice Garden");
  });

  it("filters Veg and Non-Veg using structured availability", async () => {
    const vegetarian = await mockDiscoveryService.searchMerchants({ dietary: "VEG" });
    const nonVegetarian = await mockDiscoveryService.searchMerchants({ dietary: "NON_VEG" });
    expect(vegetarian.every((merchant) => merchant.dietaryAvailability.includes("VEG"))).toBe(true);
    expect(
      nonVegetarian.every((merchant) => merchant.dietaryAvailability.includes("NON_VEG")),
    ).toBe(true);
  });

  it("clears dietary filtering with All", async () => {
    const all = await mockDiscoveryService.searchMerchants({ dietary: "ALL" });
    expect(all).toHaveLength(mockLandingDiscoveryData.merchants.length);
  });

  it("filters open merchants", async () => {
    const results = await mockDiscoveryService.searchMerchants({ openNow: true });
    expect(results.every((merchant) => merchant.isOpen)).toBe(true);
    expect(results.length).toBeLessThan(mockLandingDiscoveryData.merchants.length);
  });

  it("filters free delivery", async () => {
    const results = await mockDiscoveryService.searchMerchants({ freeDelivery: true });
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((merchant) => merchant.deliveryFeeMinor === 0)).toBe(true);
  });

  it("filters minimum rating", async () => {
    const results = await mockDiscoveryService.searchMerchants({ minimumRating: 4.5 });
    expect(results.every((merchant) => merchant.rating >= 4.5)).toBe(true);
  });

  it("filters maximum delivery time", async () => {
    const results = await mockDiscoveryService.searchMerchants({ maximumDeliveryMinutes: 30 });
    expect(results.every((merchant) => merchant.etaMinutes.max <= 30)).toBe(true);
  });

  it("filters cuisines and price levels", async () => {
    const chinese = await mockDiscoveryService.searchMerchants({ cuisines: ["Chinese"] });
    const premium = await mockDiscoveryService.searchMerchants({ priceLevels: [4] });
    expect(chinese.every((merchant) => merchant.cuisine.includes("Chinese"))).toBe(true);
    expect(premium).toHaveLength(1);
    expect(premium[0]?.name).toBe("Regency Hotel Kitchen");
  });

  it("sorts by rating, delivery time, distance, and price", async () => {
    const rating = await mockDiscoveryService.searchMerchants({ sort: "RATING" });
    const eta = await mockDiscoveryService.searchMerchants({ sort: "DELIVERY_TIME" });
    const distance = await mockDiscoveryService.searchMerchants({ sort: "DISTANCE" });
    const price = await mockDiscoveryService.searchMerchants({ sort: "PRICE" });
    expect(rating[0]?.rating).toBeGreaterThanOrEqual(rating[1]?.rating ?? 0);
    expect(eta[0]?.etaMinutes.max).toBeLessThanOrEqual(eta[1]?.etaMinutes.max ?? 100);
    expect(distance[0]?.distanceKm).toBeLessThanOrEqual(distance[1]?.distanceKm ?? 100);
    expect(price[0]?.priceLevel).toBeLessThanOrEqual(price[1]?.priceLevel ?? 4);
  });

  it("returns an empty result set for an unmatched query", async () => {
    await expect(
      mockDiscoveryService.searchMerchants({ query: "xyz-not-a-place" }),
    ).resolves.toEqual([]);
  });

  it("keeps location in the future-ready service contract", async () => {
    const results = await mockDiscoveryService.searchMerchants({
      location: "Koramangala, Bengaluru",
    });
    expect(results).toHaveLength(mockLandingDiscoveryData.merchants.length);
  });

  it("creates encoded merchant navigation contracts", () => {
    expect(merchantDetailHref("merchant-spice-garden")).toBe("/restaurants/merchant-spice-garden");
    expect(merchantDetailHref("merchant with space")).toBe("/restaurants/merchant%20with%20space");
  });

  it("provides a recoverable service-error boundary", async () => {
    await expect(mockDiscoveryService.searchMerchants({ simulateError: true })).rejects.toThrow(
      "Simulated discovery service error",
    );
  });

  it("uses replaceable remote demo photography", () => {
    const urls = [
      ...mockLandingDiscoveryData.categories.map((item) => item.image),
      ...mockLandingDiscoveryData.merchants.map((item) => item.image),
      ...mockLandingDiscoveryData.popularFood.map((item) => item.image),
      ...mockLandingDiscoveryData.offers.map((item) => item.image),
    ];
    expect(urls.every((url) => url.startsWith("https://images.unsplash.com/"))).toBe(true);
  });
});

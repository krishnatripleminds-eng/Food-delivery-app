import { describe, expect, it } from "vitest";
import { mockLandingDiscoveryData } from "@/data/mock/discovery";
import { mockMerchantMenus } from "@/data/mock/merchant-details";
import { merchantDetailHref } from "@/services/discovery-service";
import { mockDiscoveryService } from "@/services/mock-discovery-service";

describe("mock merchant details service", () => {
  it("loads merchant details through the service", async () => {
    const request = mockDiscoveryService.getMerchantDetails("merchant-spice-garden");
    expect(request).toBeInstanceOf(Promise);
    const details = await request;
    expect(details?.merchant.name).toBe("The Spice Garden");
    expect(details?.merchant.businessType).toBe("RESTAURANT");
  });

  it("returns null for a missing merchant", async () => {
    await expect(mockDiscoveryService.getMerchantDetails("missing-merchant")).resolves.toBeNull();
    await expect(mockDiscoveryService.getMerchantMenu("missing-merchant")).resolves.toBeNull();
  });

  it("loads structured menu categories and items", async () => {
    const request = mockDiscoveryService.getMerchantMenu("merchant-regency");
    expect(request).toBeInstanceOf(Promise);
    const menu = await request;
    expect(menu?.categories.length).toBeGreaterThanOrEqual(3);
    expect(menu?.items.length).toBeGreaterThanOrEqual(4);
    expect(menu?.items.every((item) => item.merchantId === "merchant-regency")).toBe(true);
  });

  it("provides a menu for every canonical merchant", () => {
    expect(Object.keys(mockMerchantMenus)).toHaveLength(mockLandingDiscoveryData.merchants.length);
    expect(Object.values(mockMerchantMenus).every((menu) => menu.items.length >= 4)).toBe(true);
  });

  it("preserves unavailable menu items", async () => {
    const menu = await mockDiscoveryService.getMerchantMenu("merchant-midnight-bakes");
    expect(menu?.items.some((item) => !item.available)).toBe(true);
  });

  it("represents open and closed ordering states", async () => {
    const open = await mockDiscoveryService.getMerchantDetails("merchant-stone-oven");
    const closed = await mockDiscoveryService.getMerchantDetails("merchant-midnight-bakes");
    expect(open?.merchant.isOpen).toBe(true);
    expect(closed?.merchant.isOpen).toBe(false);
    expect(closed?.nextOpeningTime).toBeTruthy();
  });

  it("renders hotels and restaurants from one canonical model", async () => {
    const hotel = await mockDiscoveryService.getMerchantDetails("merchant-regency");
    const restaurant = await mockDiscoveryService.getMerchantDetails("merchant-spice-garden");
    expect(hotel?.merchant.businessType).toBe("HOTEL");
    expect(restaurant?.merchant.businessType).toBe("RESTAURANT");
  });

  it("loads demo offers and the canonical rating summary", async () => {
    const offers = await mockDiscoveryService.getMerchantOffers("merchant-spice-garden");
    const reviews = await mockDiscoveryService.getMerchantReviewSummary("merchant-spice-garden");
    expect(offers[0]).toMatchObject({ merchantId: "merchant-spice-garden", isDemo: true });
    expect(reviews).toMatchObject({ merchantId: "merchant-spice-garden", rating: 4.7 });
  });

  it("retains discovery-to-merchant navigation", () => {
    expect(merchantDetailHref("merchant-regency")).toBe("/restaurants/merchant-regency");
  });

  it("exposes a recoverable merchant service error", async () => {
    await expect(
      mockDiscoveryService.getMerchantDetails("merchant-regency", { simulateError: true }),
    ).rejects.toThrow("Simulated merchant service error");
  });
});

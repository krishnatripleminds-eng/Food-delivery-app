import { mockLandingDiscoveryData } from "@/data/mock/discovery";
import {
  mockMerchantDetails,
  mockMerchantMenus,
  mockMerchantOffers,
  mockMerchantReviewSummaries,
} from "@/data/mock/merchant-details";
import type { MerchantServiceOptions } from "@/services/discovery-service";
import { type DiscoveryService, matchesDietaryFilter } from "@/services/discovery-service";
import type {
  DiscoveryPageData,
  LandingDiscoveryData,
  Merchant,
  MerchantSearchParams,
} from "@/types/discovery";

function cloneLandingData(): LandingDiscoveryData {
  return structuredClone(mockLandingDiscoveryData);
}

function waitForMock<T>(value: T): Promise<T> {
  return new Promise((resolve) => {
    globalThis.setTimeout(() => resolve(value), 180);
  });
}

async function rejectWhenRequested(options?: MerchantServiceOptions) {
  if (!options?.simulateError) return;
  await waitForMock(null);
  throw new Error("Simulated merchant service error");
}

function merchantSearchText(merchant: Merchant) {
  const dishes = mockLandingDiscoveryData.popularFood
    .filter((item) => item.merchantId === merchant.id)
    .map((item) => item.name);

  return [merchant.name, merchant.businessType, merchant.area, ...merchant.cuisine, ...dishes]
    .join(" ")
    .toLocaleLowerCase();
}

function getDiscoveryData(): DiscoveryPageData {
  return {
    ...cloneLandingData(),
    availableCuisines: Array.from(
      new Set(mockLandingDiscoveryData.merchants.flatMap((merchant) => merchant.cuisine)),
    ).toSorted(),
  };
}

export const mockDiscoveryService: DiscoveryService = {
  async getLandingData() {
    return waitForMock(cloneLandingData());
  },

  async getDiscoveryData() {
    return waitForMock(getDiscoveryData());
  },

  async searchMerchants(params: MerchantSearchParams): Promise<Merchant[]> {
    if (params.simulateError) {
      await waitForMock(null);
      throw new Error("Simulated discovery service error");
    }

    const query = params.query?.trim().toLocaleLowerCase() ?? "";
    const category = params.category?.trim().replaceAll("-", " ").toLocaleLowerCase() ?? "";
    const dietary = params.dietary ?? "ALL";
    const matching = mockLandingDiscoveryData.merchants.filter((merchant) => {
      const searchable = merchantSearchText(merchant);
      const cuisineMatches =
        !params.cuisines?.length ||
        params.cuisines.some((cuisine) =>
          merchant.cuisine.some(
            (value) => value.toLocaleLowerCase() === cuisine.toLocaleLowerCase(),
          ),
        );

      return (
        searchable.includes(query) &&
        searchable.includes(category) &&
        matchesDietaryFilter(merchant.dietaryAvailability, dietary) &&
        (!params.openNow || merchant.isOpen) &&
        (!params.freeDelivery || merchant.deliveryFeeMinor === 0) &&
        (!params.minimumRating || merchant.rating >= params.minimumRating) &&
        (!params.maximumDeliveryMinutes ||
          merchant.etaMinutes.max <= params.maximumDeliveryMinutes) &&
        cuisineMatches &&
        (!params.priceLevels?.length || params.priceLevels.includes(merchant.priceLevel))
      );
    });

    const sorted = matching.toSorted((left, right) => {
      if (params.sort === "RATING") return right.rating - left.rating;
      if (params.sort === "DELIVERY_TIME") return left.etaMinutes.max - right.etaMinutes.max;
      if (params.sort === "DISTANCE") return left.distanceKm - right.distanceKm;
      if (params.sort === "PRICE") return left.priceLevel - right.priceLevel;
      return (
        Number(right.featured) - Number(left.featured) ||
        Number(right.isOpen) - Number(left.isOpen) ||
        right.rating - left.rating
      );
    });

    return waitForMock(structuredClone(sorted));
  },

  async getMerchantById(merchantId: string) {
    const merchant =
      mockLandingDiscoveryData.merchants.find((item) => item.id === merchantId) ?? null;
    return waitForMock(structuredClone(merchant));
  },

  async getMerchantDetails(merchantId, options) {
    await rejectWhenRequested(options);
    return waitForMock(structuredClone(mockMerchantDetails[merchantId] ?? null));
  },

  async getMerchantMenu(merchantId, options) {
    await rejectWhenRequested(options);
    return waitForMock(structuredClone(mockMerchantMenus[merchantId] ?? null));
  },

  async getMerchantOffers(merchantId, options) {
    await rejectWhenRequested(options);
    return waitForMock(structuredClone(mockMerchantOffers[merchantId] ?? []));
  },

  async getMerchantReviewSummary(merchantId, options) {
    await rejectWhenRequested(options);
    return waitForMock(structuredClone(mockMerchantReviewSummaries[merchantId] ?? null));
  },
};

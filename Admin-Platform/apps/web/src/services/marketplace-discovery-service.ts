import { apiConfig } from "@/config/api-config";
import { mockLandingDiscoveryData } from "@/data/mock/discovery";
import {
  mockMerchantDetails,
  mockMerchantMenus,
  mockMerchantOffers,
  mockMerchantReviewSummaries,
} from "@/data/mock/merchant-details";
import { demoImageFallback, demoImages } from "@/lib/demo-images";
import { customizationGroupsForItem } from "@/features/merchant/merchant-menu-state";
import type { DiscoveryService, MerchantServiceOptions } from "@/services/discovery-service";
import { matchesDietaryFilter } from "@/services/discovery-service";
import type {
  DiscoveryPageData,
  LandingDiscoveryData,
  Merchant,
  MerchantSearchParams,
} from "@/types/discovery";
import type {
  CustomizationGroup,
  MerchantDetails,
  MerchantMenuData,
  MerchantOffer,
  MerchantReviewSummary,
} from "@/types/merchant-detail";

interface PublicCustomizationGroup {
  id: string;
  name: string;
  selectionType: "SINGLE" | "MULTIPLE";
  required: boolean;
  minimumSelections: number;
  maximumSelections: number;
  options: Array<{
    id: string;
    name: string;
    priceDeltaMinor: number;
    available: boolean;
  }>;
}

interface PublicRestaurant {
  id: string;
  slug: string;
  displayName: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  businessType: "RESTAURANT" | "HOTEL";
  cuisines: string[];
  addressSummary: string | null;
  locality: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  businessHours: unknown;
  operationalStatus: "OPEN" | "CLOSED" | "PAUSED" | "TEMPORARILY_UNAVAILABLE";
  minimumOrderMinor: number;
  deliveryEta: { min: number; max: number } | null;
  deliveryFeeMinor: number;
}

interface PublicMenu {
  categories: Array<{
    id: string;
    name: string;
    description: string | null;
    displayOrder: number;
    items: Array<{
      id: string;
      name: string;
      description: string | null;
      imageUrl: string | null;
      priceMinor: number;
      currency: string;
      dietaryType: "VEG" | "NON_VEG" | "VEGAN" | "EGG" | "OTHER" | "ALCOHOLIC" | "NON_ALCOHOLIC";
      customizationOptions: PublicCustomizationGroup[];
      available: boolean;
      displayOrder: number;
    }>;
  }>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function safeNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Public menu responses are sanitized by the API, but older/partially migrated
 * records can still contain a null or malformed customization payload. Keep
 * that payload at the public boundary instead of allowing a `.map`/`.filter`
 * exception to break the whole menu page.
 */
function normalizePublicCustomizationGroups(value: unknown): PublicCustomizationGroup[] {
  if (!Array.isArray(value)) return [];

  return value.flatMap((rawGroup) => {
    if (
      !isRecord(rawGroup) ||
      typeof rawGroup.id !== "string" ||
      !rawGroup.id ||
      !Array.isArray(rawGroup.options)
    )
      return [];
    const selectionType = rawGroup.selectionType === "MULTIPLE" ? "MULTIPLE" : "SINGLE";
    const options = rawGroup.options.flatMap((rawOption) => {
      if (!isRecord(rawOption) || typeof rawOption.id !== "string" || rawOption.available === false)
        return [];
      return [
        {
          id: rawOption.id,
          name: typeof rawOption.name === "string" ? rawOption.name : "Option",
          priceDeltaMinor: safeNumber(rawOption.priceDeltaMinor),
          available: rawOption.available !== false,
        },
      ];
    });
    if (!options.length) return [];

    const maximumSelections = Math.max(
      1,
      Math.min(Math.trunc(safeNumber(rawGroup.maximumSelections, 1)), options.length),
    );
    const minimumSelections = Math.max(
      0,
      Math.min(Math.trunc(safeNumber(rawGroup.minimumSelections)), maximumSelections),
    );
    return [
      {
        id: rawGroup.id,
        name: typeof rawGroup.name === "string" ? rawGroup.name : "Options",
        selectionType,
        required: rawGroup.required === true && minimumSelections > 0,
        minimumSelections,
        maximumSelections,
        options,
      },
    ];
  });
}

export function toCustomerCustomizationGroups(groups: unknown): CustomizationGroup[] {
  return normalizePublicCustomizationGroups(groups).map((group) => ({
    id: group.id,
    name: group.name,
    selectionType: group.selectionType,
    required: group.required,
    minimumSelections: group.minimumSelections,
    maximumSelections: group.maximumSelections,
    options: group.options.map((option) => ({
      id: option.id,
      name: option.name,
      priceDeltaMinor: option.priceDeltaMinor,
      available: option.available,
    })),
  }));
}

async function publicRequest<T>(path: string, options?: MerchantServiceOptions): Promise<T> {
  if (options?.simulateError) throw new Error("Simulated public restaurant API error");
  const response = await fetch(`${apiConfig.baseUrl}/public/restaurants${path}`);
  if (!response.ok) throw new Error(response.status === 404 ? "NOT_FOUND" : "PUBLIC_API_ERROR");
  return (await response.json()) as T;
}

function dietaryAvailability(cuisines: string[]): Merchant["dietaryAvailability"] {
  const value = cuisines.join(" ").toLowerCase();
  if (value.includes("vegetarian") || value.includes("vegan")) return ["VEG"];
  return ["VEG", "NON_VEG"];
}

const restaurantFallbackImages = [
  demoImages.indian,
  demoImages.curry,
  demoImages.dosa,
  demoImages.noodles,
  demoImages.pizzaOven,
  demoImages.burgerStack,
  demoImages.healthy,
  demoImages.dessert,
  demoImages.juice,
] as const;

export function restaurantFallbackImage(
  restaurant: Pick<PublicRestaurant, "slug" | "cuisines" | "businessType">,
) {
  const cuisineText = restaurant.cuisines.join(" ").toLowerCase();
  const preferred = cuisineText.includes("pizza")
    ? [demoImages.pizzaOven, demoImages.pizza]
    : cuisineText.includes("burger") || cuisineText.includes("fast food")
      ? [demoImages.burgerStack, demoImages.burger]
      : cuisineText.includes("south indian") || cuisineText.includes("dosa")
        ? [demoImages.dosa, demoImages.indian]
        : cuisineText.includes("chinese") || cuisineText.includes("noodle")
          ? [demoImages.noodles, demoImages.dumplings]
          : cuisineText.includes("dessert") || cuisineText.includes("bakery")
            ? [demoImages.dessert, demoImages.coffee]
            : cuisineText.includes("beverage") || cuisineText.includes("cafe")
              ? [demoImages.juice, demoImages.coffee]
              : restaurant.businessType === "HOTEL"
                ? [demoImages.indian, demoImages.curry]
                : restaurantFallbackImages;
  const hash = [...restaurant.slug].reduce((total, character) => total + character.charCodeAt(0), 0);
  return preferred[hash % preferred.length] ?? demoImageFallback;
}

function toMerchant(restaurant: PublicRestaurant): Merchant {
  // The public API only returns restaurants after approval/publication
  // filtering. Operational status is the remaining customer-facing state.
  const isVisible = restaurant.operationalStatus === "OPEN";

  return {
    id: restaurant.slug,
    name: restaurant.displayName,
    businessType: restaurant.businessType,
    image: restaurant.coverImageUrl ?? restaurant.logoUrl ?? demoImageFallback,
    imageAlt: `${restaurant.displayName} restaurant`,
    fallbackImage: restaurantFallbackImage(restaurant),
    rating: 0,
    ratingCount: 0,
    cuisine: restaurant.cuisines,
    etaMinutes: restaurant.deliveryEta ?? { min: 30, max: 45 },
    deliveryFeeMinor: restaurant.deliveryFeeMinor,
    minimumOrderMinor: restaurant.minimumOrderMinor,
    isOpen: isVisible,
    dietaryAvailability: dietaryAvailability(restaurant.cuisines),
    area:
      [restaurant.locality, restaurant.city].filter(Boolean).join(", ") ||
      "Location available at checkout",
    distanceKm: 0,
    priceLevel: 2,
  };
}

async function listRestaurants() {
  return publicRequest<PublicRestaurant[]>("");
}

async function getRestaurant(slug: string, options?: MerchantServiceOptions) {
  try {
    return await publicRequest<PublicRestaurant>(`/${encodeURIComponent(slug)}`, options);
  } catch (error) {
    if (error instanceof Error && error.message === "NOT_FOUND") return null;
    throw error;
  }
}

function baseLanding(restaurants: PublicRestaurant[]): LandingDiscoveryData {
  return {
    categories: structuredClone(mockLandingDiscoveryData.categories),
    merchants: restaurants.map(toMerchant),
    popularFood: structuredClone(mockLandingDiscoveryData.popularFood),
    offers: structuredClone(mockLandingDiscoveryData.offers),
    collections: structuredClone(mockLandingDiscoveryData.collections),
  };
}

function matchesSearch(merchant: Merchant, params: MerchantSearchParams) {
  const query = params.query?.trim().toLowerCase() ?? "";
  const category = params.category?.trim().replaceAll("-", " ").toLowerCase() ?? "";
  const searchable = [merchant.name, merchant.businessType, merchant.area, ...merchant.cuisine]
    .join(" ")
    .toLowerCase();
  return (
    searchable.includes(query) &&
    searchable.includes(category) &&
    matchesDietaryFilter(merchant.dietaryAvailability, params.dietary ?? "ALL") &&
    (!params.openNow || merchant.isOpen) &&
    (!params.freeDelivery || merchant.deliveryFeeMinor === 0) &&
    (!params.maximumDeliveryMinutes || merchant.etaMinutes.max <= params.maximumDeliveryMinutes) &&
    (!params.cuisines?.length ||
      params.cuisines.some((cuisine) =>
        merchant.cuisine.some((value) => value.toLowerCase() === cuisine.toLowerCase()),
      ))
  );
}

export const marketplaceDiscoveryService: DiscoveryService = {
  async getLandingData() {
    try {
      return baseLanding(await listRestaurants());
    } catch {
      // Keep the demo marketplace visible while the local API/database is starting.
      return structuredClone(mockLandingDiscoveryData);
    }
  },
  async getDiscoveryData(): Promise<DiscoveryPageData> {
    let data: LandingDiscoveryData;
    try {
      data = baseLanding(await listRestaurants());
    } catch {
      data = structuredClone(mockLandingDiscoveryData);
    }
    return {
      ...data,
      availableCuisines: [
        ...new Set(data.merchants.flatMap((merchant) => merchant.cuisine)),
      ].toSorted(),
    };
  },
  async searchMerchants(params) {
    if (params.simulateError) throw new Error("Simulated public restaurant API error");
    let restaurants: PublicRestaurant[];
    try {
      restaurants = await listRestaurants();
    } catch {
      return mockLandingDiscoveryData.merchants
        .filter((merchant) => matchesSearch(merchant, params))
        .toSorted((left, right) => {
          if (params.sort === "DELIVERY_TIME") return left.etaMinutes.max - right.etaMinutes.max;
          if (params.sort === "PRICE") return left.priceLevel - right.priceLevel;
          return Number(right.isOpen) - Number(left.isOpen) || left.name.localeCompare(right.name);
        });
    }
    const merchants = restaurants
      .map(toMerchant)
      .filter((merchant) => matchesSearch(merchant, params));
    return merchants.toSorted((left, right) => {
      if (params.sort === "DELIVERY_TIME") return left.etaMinutes.max - right.etaMinutes.max;
      if (params.sort === "PRICE") return left.priceLevel - right.priceLevel;
      return Number(right.isOpen) - Number(left.isOpen) || left.name.localeCompare(right.name);
    });
  },
  async getMerchantById(merchantId) {
    // The seeded demo marketplace uses stable `merchant-*` slugs that are
    // intentionally not persisted in the API database. Resolve those
    // canonical fixtures locally instead of requesting an endpoint that can
    // only return 404 (and then leaving checkout without a merchant).
    const demoMerchant = mockMerchantDetails[merchantId]?.merchant;
    if (demoMerchant) return structuredClone(demoMerchant);
    const restaurant = await getRestaurant(merchantId);
    return restaurant ? toMerchant(restaurant) : null;
  },
  async getMerchantDetails(merchantId, options): Promise<MerchantDetails | null> {
    let restaurant: PublicRestaurant | null;
    try {
      restaurant = await getRestaurant(merchantId, options);
    } catch (error) {
      if (!options?.simulateError && mockMerchantDetails[merchantId]) {
        return structuredClone(mockMerchantDetails[merchantId]);
      }
      throw error;
    }
    if (!restaurant) return structuredClone(mockMerchantDetails[merchantId] ?? null);
    return {
      merchant: toMerchant(restaurant),
      about:
        restaurant.description ?? "Restaurant information supplied by this Restaurant Partner.",
      address: restaurant.addressSummary ?? "Address available at checkout",
      operatingHours: restaurant.businessHours
        ? "See current operating schedule"
        : "Hours not supplied",
      deliveryCoverage:
        [restaurant.city, restaurant.region].filter(Boolean).join(", ") ||
        "Coverage calculated at checkout",
    };
  },
  async getMerchantMenu(merchantId, options): Promise<MerchantMenuData | null> {
    const demoMenu = mockMerchantMenus[merchantId];
    const withAutomaticPortions = (menu: MerchantMenuData) => ({
      ...menu,
      items: menu.items.map((item) => ({ ...item, customizationGroups: customizationGroupsForItem(item) })),
    });
    if (demoMenu && !options?.simulateError) return withAutomaticPortions(structuredClone(demoMenu));
    try {
      const menu = await publicRequest<PublicMenu>(
        `/${encodeURIComponent(merchantId)}/menu`,
        options,
      );
      return {
        categories: menu.categories.map((category) => ({
          id: category.id,
          merchantId,
          name: category.name,
          sortOrder: category.displayOrder,
        })),
        items: menu.categories.flatMap((category) =>
          category.items.flatMap((item) => {
            if (!item.id || !item.name || !Number.isFinite(item.priceMinor) || item.priceMinor < 0)
              return [];
            return [
              {
                id: item.id,
                merchantId,
                categoryId: category.id,
                name: item.name,
                description: item.description ?? "",
                image: item.imageUrl ?? demoImageFallback,
                imageAlt: item.name,
                priceMinor: Math.trunc(item.priceMinor),
                foodType:
                  item.dietaryType === "NON_VEG" || item.dietaryType === "EGG"
                    ? ("NON_VEG" as const)
                    : ("VEG" as const),
                available: item.available === true,
                isPopular: false,
                customizationGroups: toCustomerCustomizationGroups(item.customizationOptions),
              },
            ];
          }),
        ),
      };
    } catch (error) {
      if (error instanceof Error && error.message === "NOT_FOUND") {
        return mockMerchantMenus[merchantId] ? withAutomaticPortions(structuredClone(mockMerchantMenus[merchantId])) : null;
      }
      if (!options?.simulateError && mockMerchantMenus[merchantId]) {
        return withAutomaticPortions(structuredClone(mockMerchantMenus[merchantId]));
      }
      throw error;
    }
  },
  async getMerchantOffers(merchantId, options): Promise<MerchantOffer[]> {
    if (options?.simulateError) throw new Error("Simulated public restaurant API error");
    return structuredClone(mockMerchantOffers[merchantId] ?? []);
  },
  async getMerchantReviewSummary(merchantId, options): Promise<MerchantReviewSummary | null> {
    try {
      const restaurant = await getRestaurant(merchantId);
      return restaurant
        ? { merchantId, rating: 0, ratingCount: 0 }
        : structuredClone(mockMerchantReviewSummaries[merchantId] ?? null);
    } catch (error) {
      if (!options?.simulateError && mockMerchantReviewSummaries[merchantId]) {
        return structuredClone(mockMerchantReviewSummaries[merchantId]);
      }
      throw error;
    }
  },
};

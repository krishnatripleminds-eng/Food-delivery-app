export const dietaryFilters = ["ALL", "VEG", "NON_VEG"] as const;
export type DietaryFilter = (typeof dietaryFilters)[number];

export const foodTypes = ["VEG", "NON_VEG"] as const;
export type FoodType = (typeof foodTypes)[number];

export const businessTypes = ["RESTAURANT", "HOTEL"] as const;
export type BusinessType = (typeof businessTypes)[number];

export const discoverySorts = [
  "RECOMMENDED",
  "RATING",
  "DELIVERY_TIME",
  "DISTANCE",
  "PRICE",
] as const;
export type DiscoverySort = (typeof discoverySorts)[number];

export const discoveryCuisineOptions = [
  "Indian",
  "Chinese",
  "Pizza",
  "Burgers",
  "South Indian",
  "Desserts",
  "Beverages",
  "Fast Food",
  "Healthy",
  "Bakery",
  "Continental",
] as const;

export interface Category {
  id: string;
  name: string;
  description: string;
  image: string;
  imageAlt: string;
  query: string;
}

export interface Merchant {
  id: string;
  name: string;
  businessType: BusinessType;
  image: string;
  imageAlt: string;
  /** Used only when a persisted cover/logo URL is absent or cannot load. */
  fallbackImage?: string;
  rating: number;
  ratingCount: number;
  cuisine: string[];
  etaMinutes: { min: number; max: number };
  deliveryFeeMinor: number;
  minimumOrderMinor?: number;
  offerLabel?: string;
  isOpen: boolean;
  dietaryAvailability: FoodType[];
  area: string;
  distanceKm: number;
  priceLevel: 1 | 2 | 3 | 4;
  promoted?: boolean;
  featured?: boolean;
}

export interface FoodItem {
  id: string;
  merchantId: string;
  merchantName: string;
  name: string;
  image: string;
  imageAlt: string;
  priceMinor: number;
  foodType: FoodType;
  rating?: number;
  available: boolean;
}

export interface Offer {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  code?: string;
  merchantId?: string;
  tone: "SAFFRON" | "MINT" | "PLUM" | "CORAL";
  isDemo: true;
}

export interface DiscoveryCollection {
  id: string;
  title: string;
  description: string;
  kind: "MERCHANT" | "FOOD";
  itemIds: string[];
}

export interface LandingDiscoveryData {
  categories: Category[];
  merchants: Merchant[];
  popularFood: FoodItem[];
  offers: Offer[];
  collections: DiscoveryCollection[];
}

export interface MerchantSearchParams {
  query?: string;
  dietary?: DietaryFilter;
  location?: string;
  category?: string;
  sort?: DiscoverySort;
  openNow?: boolean;
  freeDelivery?: boolean;
  minimumRating?: 4 | 4.5;
  maximumDeliveryMinutes?: 30 | 45;
  cuisines?: string[];
  priceLevels?: Array<1 | 2 | 3 | 4>;
  simulateError?: boolean;
}

export interface DiscoveryPageData extends LandingDiscoveryData {
  availableCuisines: string[];
}

export interface DiscoveryQueryState {
  query: string;
  category: string;
  dietary: DietaryFilter;
  sort: DiscoverySort;
  openNow: boolean;
  freeDelivery: boolean;
  minimumRating?: 4 | 4.5;
  maximumDeliveryMinutes?: 30 | 45;
  cuisines: string[];
  priceLevels: Array<1 | 2 | 3 | 4>;
  location: string;
  simulateError?: boolean;
}

import type { DietaryFilter, FoodType, Merchant } from "@/types/discovery";

export type CustomizationSelectionType = "SINGLE" | "MULTIPLE";

export interface CustomizationOption {
  id: string;
  name: string;
  priceDeltaMinor: number;
  available: boolean;
}

export interface CustomizationGroup {
  id: string;
  name: string;
  selectionType: CustomizationSelectionType;
  required: boolean;
  minimumSelections: number;
  maximumSelections: number;
  options: CustomizationOption[];
}

export interface MenuCategory {
  id: string;
  merchantId: string;
  name: string;
  sortOrder: number;
}

export interface MenuItem {
  id: string;
  merchantId: string;
  categoryId: string;
  name: string;
  description: string;
  image: string;
  imageAlt: string;
  priceMinor: number;
  foodType: FoodType;
  available: boolean;
  rating?: number;
  isPopular: boolean;
  customizationGroups: CustomizationGroup[];
}

export interface MerchantOffer {
  id: string;
  merchantId: string;
  title: string;
  description: string;
  isDemo: true;
}

export interface MerchantReviewSummary {
  merchantId: string;
  rating: number;
  ratingCount: number;
}

export interface MerchantDetails {
  merchant: Merchant;
  about: string;
  address: string;
  operatingHours: string;
  nextOpeningTime?: string;
  deliveryCoverage: string;
}

export interface MerchantMenuData {
  categories: MenuCategory[];
  items: MenuItem[];
}

export interface MerchantPageData {
  details: MerchantDetails;
  menu: MerchantMenuData;
  offers: MerchantOffer[];
  reviewSummary: MerchantReviewSummary;
}

export interface MerchantMenuQueryState {
  category: string;
  dietary: DietaryFilter;
  search: string;
  simulateError?: boolean;
}

export type CustomizationSelections = Record<string, string[]>;

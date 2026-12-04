import type { PublicMenuCustomizationGroup } from "./restaurant.customizations";

export type BusinessType = "RESTAURANT" | "HOTEL";
export type ApprovalStatus =
  | "DRAFT"
  | "SUBMITTED"
  | "UNDER_REVIEW"
  | "APPROVED"
  | "REJECTED"
  | "SUSPENDED";
export type PublicationStatus =
  | "UNPUBLISHED"
  | "PUBLISHED"
  | "UNPUBLISHED_BY_PARTNER"
  | "UNPUBLISHED_BY_PLATFORM";
export type OperationalStatus = "OPEN" | "CLOSED" | "PAUSED" | "TEMPORARILY_UNAVAILABLE";
export type MenuPublicationStatus = "DRAFT" | "PUBLISHED";
export type MenuItemAvailability = "AVAILABLE" | "UNAVAILABLE";
export type DietaryType = "VEG" | "NON_VEG" | "VEGAN" | "EGG" | "OTHER" | "ALCOHOLIC" | "NON_ALCOHOLIC";
export type MenuServingUnit = "PLATE" | "BOWL" | "GLASS" | "CUP" | "PIECE" | "BOX" | "PACK" | "KG" | "LITRE";

export interface RestaurantRow {
  id: string;
  merchantId: string;
  businessType: BusinessType;
  displayName: string;
  description: string | null;
  slug: string;
  logoUrl: string | null;
  coverImageUrl: string | null;
  cuisines: string[];
  publicPhone: string | null;
  businessHours: unknown;
  minimumOrderMinor: number;
  deliveryEtaMin: number | null;
  deliveryEtaMax: number | null;
  deliveryRadiusKm?: number;
  deliveryFeeMinor: number;
  approvalStatus: ApprovalStatus;
  publicationStatus: PublicationStatus;
  operationalStatus: OperationalStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
  location?: LocationRow | null;
}

export interface LocationRow {
  id: string;
  label?: string | null;
  addressLine1: string;
  addressLine2: string | null;
  locality: string | null;
  city: string;
  region: string;
  postalCode: string;
  countryCode: string;
  latitude: string | number | null;
  longitude: string | number | null;
  placeId: string | null;
  isPrimary: boolean;
}

export interface PartnerLocationResponse {
  id: string;
  label: string | null;
  addressLine1: string;
  addressLine2: string | null;
  locality: string | null;
  city: string;
  region: string;
  postalCode: string;
  countryCode: string;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
  isPrimary: boolean;
}

export interface MenuCategoryRow {
  id: string;
  menuId: string;
  name: string;
  description: string | null;
  displayOrder: number;
  publicationStatus: MenuPublicationStatus;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface MenuItemRow {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  priceMinor: number;
  currency: string;
  dietaryType: DietaryType;
  servingUnit?: MenuServingUnit;
  customizationOptions: unknown;
  availability: MenuItemAvailability;
  publicationStatus: MenuPublicationStatus;
  displayOrder: number;
  createdAt: Date | string;
  updatedAt: Date | string;
}

export interface PartnerRestaurantResponse {
  id: string;
  businessType: BusinessType;
  displayName: string;
  description: string | null;
  slug: string;
  logoUrl: string | null;
  coverImageUrl: string | null;
  cuisines: string[];
  publicPhone: string | null;
  businessHours: unknown;
  minimumOrderMinor: number;
  deliveryEta: { min: number; max: number } | null;
  deliveryRadiusKm: number;
  deliveryFeeMinor: number;
  approvalStatus: ApprovalStatus;
  publicationStatus: PublicationStatus;
  operationalStatus: OperationalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface PublicRestaurantResponse {
  id: string;
  slug: string;
  displayName: string;
  description: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  businessType: BusinessType;
  cuisines: string[];
  addressSummary: string | null;
  locality: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  businessHours: unknown;
  operationalStatus: OperationalStatus;
  minimumOrderMinor: number;
  deliveryEta: { min: number; max: number } | null;
  deliveryRadiusKm: number;
  deliveryFeeMinor: number;
}

export interface PartnerMenuResponse {
  categories: Array<{
    id: string;
    name: string;
    description: string | null;
    displayOrder: number;
    publicationStatus: MenuPublicationStatus;
    items: Array<{
      id: string;
      name: string;
      description: string | null;
      imageUrl: string | null;
      priceMinor: number;
      currency: string;
      dietaryType: DietaryType;
      servingUnit: MenuServingUnit;
      customizationOptions: unknown;
      availability: MenuItemAvailability;
      publicationStatus: MenuPublicationStatus;
      displayOrder: number;
    }>;
  }>;
}

export interface PublicMenuResponse {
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
      dietaryType: DietaryType;
      servingUnit: MenuServingUnit;
      customizationOptions: PublicMenuCustomizationGroup[];
      available: boolean;
      displayOrder: number;
    }>;
  }>;
}

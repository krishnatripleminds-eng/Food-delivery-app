import { toPublicCustomizationOptions } from "./restaurant.customizations";
import type {
  LocationRow,
  MenuCategoryRow,
  MenuItemRow,
  PartnerLocationResponse,
  PartnerMenuResponse,
  PartnerRestaurantResponse,
  PublicMenuResponse,
  PublicRestaurantResponse,
  RestaurantRow,
} from "./restaurant.types";

function iso(value: Date | string) {
  return new Date(value).toISOString();
}

function coordinate(value: string | number | null | undefined) {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function deliveryEta(row: RestaurantRow) {
  return row.deliveryEtaMin === null || row.deliveryEtaMax === null
    ? null
    : { min: row.deliveryEtaMin, max: row.deliveryEtaMax };
}

export function effectiveOperationalStatus(row: RestaurantRow) {
  const schedule = row.businessHours as Record<string, unknown> | null;
  if (!schedule || schedule.mode !== "AUTO") return row.operationalStatus;
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const day = schedule[days[new Date().getDay()] ?? "sunday"];
  if (!day || typeof day !== "object" || Array.isArray(day) || (day as Record<string, unknown>).closed === true) return "CLOSED" as const;
  const slots = (day as Record<string, unknown>).slots;
  const now = `${String(new Date().getHours()).padStart(2, "0")}:${String(new Date().getMinutes()).padStart(2, "0")}`;
  return Array.isArray(slots) && slots.some((slot) => { if (!slot || typeof slot !== "object") return false; const item = slot as Record<string, unknown>; return typeof item.start === "string" && typeof item.end === "string" && now >= item.start && now < item.end; }) ? "OPEN" : "CLOSED";
}

export function toPartnerLocation(row: LocationRow): PartnerLocationResponse {
  return {
    id: row.id,
    label: row.label ?? null,
    addressLine1: row.addressLine1,
    addressLine2: row.addressLine2,
    locality: row.locality,
    city: row.city,
    region: row.region,
    postalCode: row.postalCode,
    countryCode: row.countryCode,
    latitude: coordinate(row.latitude),
    longitude: coordinate(row.longitude),
    placeId: row.placeId,
    isPrimary: row.isPrimary,
  };
}

export function toPartnerRestaurant(row: RestaurantRow): PartnerRestaurantResponse {
  return {
    id: row.id,
    businessType: row.businessType,
    displayName: row.displayName,
    description: row.description,
    slug: row.slug,
    logoUrl: row.logoUrl,
    coverImageUrl: row.coverImageUrl,
    cuisines: row.cuisines,
    publicPhone: row.publicPhone,
    businessHours: row.businessHours,
    minimumOrderMinor: row.minimumOrderMinor,
    deliveryEta: deliveryEta(row),
    deliveryRadiusKm: Number(row.deliveryRadiusKm ?? 12),
    deliveryFeeMinor: row.deliveryFeeMinor,
    approvalStatus: row.approvalStatus,
    publicationStatus: row.publicationStatus,
    operationalStatus: effectiveOperationalStatus(row),
    createdAt: iso(row.createdAt),
    updatedAt: iso(row.updatedAt),
  };
}

export function toPublicRestaurant(row: RestaurantRow): PublicRestaurantResponse {
  const location = row.location ?? null;
  return {
    id: row.id,
    slug: row.slug,
    displayName: row.displayName,
    description: row.description,
    logoUrl: row.logoUrl,
    coverImageUrl: row.coverImageUrl,
    businessType: row.businessType,
    cuisines: row.cuisines,
    addressSummary: location
      ? [location.addressLine1, location.locality, location.city].filter(Boolean).join(", ")
      : null,
    locality: location?.locality ?? null,
    city: location?.city ?? null,
    region: location?.region ?? null,
    country: location?.countryCode ?? null,
    latitude: coordinate(location?.latitude),
    longitude: coordinate(location?.longitude),
    businessHours: row.businessHours,
    operationalStatus: effectiveOperationalStatus(row),
    minimumOrderMinor: row.minimumOrderMinor,
    deliveryEta: deliveryEta(row),
    deliveryRadiusKm: Number(row.deliveryRadiusKm ?? 12),
    deliveryFeeMinor: row.deliveryFeeMinor,
  };
}

export function toPartnerMenu(
  categories: MenuCategoryRow[],
  items: MenuItemRow[],
): PartnerMenuResponse {
  return {
    categories: categories.map((category) => ({
      id: category.id,
      name: category.name,
      description: category.description,
      displayOrder: category.displayOrder,
      publicationStatus: category.publicationStatus,
      items: items
        .filter((item) => item.categoryId === category.id)
        .map((item) => ({
          id: item.id,
          name: item.name,
          description: item.description,
          imageUrl: item.imageUrl,
          priceMinor: item.priceMinor,
          currency: item.currency,
          dietaryType: item.dietaryType,
          servingUnit: item.servingUnit ?? "PLATE",
          customizationOptions: item.customizationOptions,
          availability: item.availability,
          publicationStatus: item.publicationStatus,
          displayOrder: item.displayOrder,
        })),
    })),
  };
}

export function toPublicMenu(
  categories: MenuCategoryRow[],
  items: MenuItemRow[],
): PublicMenuResponse {
  return {
    categories: categories
      .filter((category) => category.publicationStatus === "PUBLISHED")
      .map((category) => ({
        id: category.id,
        name: category.name,
        description: category.description,
        displayOrder: category.displayOrder,
        items: items
          .filter(
            (item) => item.categoryId === category.id && item.publicationStatus === "PUBLISHED",
          )
          .map((item) => ({
            id: item.id,
            name: item.name,
            description: item.description,
            imageUrl: item.imageUrl,
            priceMinor: item.priceMinor,
            currency: item.currency,
            dietaryType: item.dietaryType,
            servingUnit: item.servingUnit ?? "PLATE",
            customizationOptions: toPublicCustomizationOptions(item.customizationOptions, Number(item.priceMinor)),
            available: item.availability === "AVAILABLE",
            displayOrder: item.displayOrder,
          })),
      })),
  };
}

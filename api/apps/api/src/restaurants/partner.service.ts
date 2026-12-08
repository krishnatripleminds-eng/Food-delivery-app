import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import type { ApplicationIdentity } from "../auth/auth.types";
import { normalizeCustomizationOptions } from "./restaurant.customizations";
import { toPartnerLocation, toPartnerMenu, toPartnerRestaurant } from "./restaurant.mapper";
// biome-ignore lint/style/useImportType: Nest runtime reflection requires a value import.
import { RestaurantRepository } from "./restaurant.repository";
import type {
  BusinessType,
  DietaryType,
  MenuItemAvailability,
  MenuServingUnit,
  MenuPublicationStatus,
  OperationalStatus,
  PublicationStatus,
} from "./restaurant.types";

const businessTypes = new Set<BusinessType>(["RESTAURANT", "HOTEL"]);
const publicationStatuses = new Set<PublicationStatus>([
  "UNPUBLISHED",
  "PUBLISHED",
  "UNPUBLISHED_BY_PARTNER",
]);
const operationalStatuses = new Set<OperationalStatus>([
  "OPEN",
  "CLOSED",
  "PAUSED",
  "TEMPORARILY_UNAVAILABLE",
]);
const menuPublicationStatuses = new Set<MenuPublicationStatus>(["DRAFT", "PUBLISHED"]);
const availabilities = new Set<MenuItemAvailability>(["AVAILABLE", "UNAVAILABLE"]);
const dietaryTypes = new Set<DietaryType>(["VEG", "NON_VEG", "VEGAN", "EGG", "OTHER", "ALCOHOLIC", "NON_ALCOHOLIC"]);
const servingUnits = new Set<MenuServingUnit>(["PLATE", "BOWL", "GLASS", "CUP", "PIECE", "BOX", "PACK", "KG", "LITRE"]);

function text(value: unknown, field: string, max = 240) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > max) {
    throw new BadRequestException(`${field} is required and must be ${max} characters or fewer.`);
  }
  return value.trim();
}

function optionalText(value: unknown, field: string, max = 1000) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return null;
  if (typeof value !== "string" || value.trim().length > max) {
    throw new BadRequestException(`${field} must be ${max} characters or fewer.`);
  }
  return value.trim();
}

function businessHours(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new BadRequestException("businessHours must contain a weekly schedule.");
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
  const output: Record<string, unknown> = {};
  const mode = (value as Record<string, unknown>).mode;
  if (mode !== undefined && mode !== "AUTO" && mode !== "MANUAL") throw new BadRequestException("businessHours.mode must be AUTO or MANUAL.");
  output.mode = mode === "MANUAL" ? "MANUAL" : "AUTO";
  for (const day of days) {
    const entry = (value as Record<string, unknown>)[day];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new BadRequestException(`businessHours.${day} is invalid.`);
    if ((entry as Record<string, unknown>).closed === true) { output[day] = { closed: true }; continue; }
    if (Array.isArray((entry as Record<string, unknown>).slots)) {
      const slots = (entry as Record<string, unknown>).slots as unknown[];
      if (!slots.length || slots.length > 8) throw new BadRequestException(`businessHours.${day} must contain 1 to 8 time slots.`);
      const normalized = slots.map((slot) => {
        if (!slot || typeof slot !== "object" || Array.isArray(slot)) throw new BadRequestException(`businessHours.${day} contains an invalid time slot.`);
        const open = (slot as Record<string, unknown>).start;
        const close = (slot as Record<string, unknown>).end;
        const delay = (slot as Record<string, unknown>).deliveryDelayMinutes ?? 0;
        if (typeof open !== "string" || typeof close !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(open) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(close) || open >= close || !Number.isInteger(delay) || Number(delay) < 0 || Number(delay) > 180) throw new BadRequestException(`businessHours.${day} contains invalid start, end, or peak delay values.`);
        return { start: open, end: close, deliveryDelayMinutes: Number(delay) };
      });
      normalized.sort((a, b) => a.start.localeCompare(b.start));
      for (let index = 1; index < normalized.length; index += 1) { const previous = normalized[index - 1]; const current = normalized[index]; if (previous && current && previous.end > current.start) throw new BadRequestException(`businessHours.${day} time slots cannot overlap.`); }
      const peakValue = (entry as Record<string, unknown>).peakSlots;
      let peakSlots: unknown[] | undefined;
      if (peakValue !== undefined) {
        if (!Array.isArray(peakValue) || peakValue.length > 8) throw new BadRequestException(`businessHours.${day}.peakSlots must contain up to 8 time slots.`);
        peakSlots = peakValue.map((peak) => {
          if (!peak || typeof peak !== "object" || Array.isArray(peak)) throw new BadRequestException(`businessHours.${day} contains an invalid peak slot.`);
          const item = peak as Record<string, unknown>;
          const start = item.start;
          const end = item.end;
          const delay = item.deliveryDelayMinutes ?? 0;
          const description = item.description;
          if (typeof start !== "string" || typeof end !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(end) || start >= end || !Number.isInteger(delay) || Number(delay) < 0 || Number(delay) > 180 || (description !== undefined && (typeof description !== "string" || description.trim().length > 180))) throw new BadRequestException(`businessHours.${day} contains invalid peak slot values.`);
          return { start, end, deliveryDelayMinutes: Number(delay), ...(typeof description === "string" && description.trim() ? { description: description.trim() } : {}) };
        });
        peakSlots.sort((a, b) => String((a as Record<string, unknown>).start).localeCompare(String((b as Record<string, unknown>).start)));
        for (let index = 1; index < peakSlots.length; index += 1) { const previous = peakSlots[index - 1] as Record<string, unknown>; const current = peakSlots[index] as Record<string, unknown>; if (String(previous.end) > String(current.start)) throw new BadRequestException(`businessHours.${day}.peakSlots cannot overlap.`); }
      }
      output[day] = peakSlots ? { slots: normalized, peakSlots } : { slots: normalized };
      continue;
    }
    const open = (entry as Record<string, unknown>).open;
    const close = (entry as Record<string, unknown>).close;
    if (typeof open !== "string" || typeof close !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(open) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(close) || open >= close) throw new BadRequestException(`businessHours.${day} must have valid start and end times.`);
    output[day] = { open, close };
  }
  return output;
}

function integer(value: unknown, field: string, minimum = 0) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum) {
    throw new BadRequestException(`${field} must be an integer of at least ${minimum}.`);
  }
  return value;
}

function slug(value: unknown) {
  const result = text(value, "slug", 120).toLowerCase();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(result)) {
    throw new BadRequestException(
      "slug must contain lowercase letters, numbers, and hyphens only.",
    );
  }
  return result;
}

function enumValue<T extends string>(value: unknown, values: Set<T>, field: string): T {
  if (typeof value !== "string" || !values.has(value as T)) {
    throw new BadRequestException(`${field} has an unsupported value.`);
  }
  return value as T;
}

function customizationOptions(value: unknown) {
  try {
    return normalizeCustomizationOptions(value);
  } catch (error) {
    throw new BadRequestException(
      error instanceof Error ? error.message : "customizationOptions is invalid.",
    );
  }
}

@Injectable()
export class PartnerService {
  categories() { return this.repository.activePlatformCategories(); }
  constructor(private readonly repository: RestaurantRepository) {}

  async me(user: ApplicationIdentity) {
    const merchant = await this.repository.ensureMerchant(user.id, user.displayName);
    const restaurants = await this.repository.listOwnedRestaurants(user.id);
    return {
      id: merchant.id,
      displayName: merchant.displayName,
      restaurants: restaurants.map(toPartnerRestaurant),
    };
  }

  async listRestaurants(user: ApplicationIdentity) {
    await this.repository.ensureMerchant(user.id, user.displayName);
    return (await this.repository.listOwnedRestaurants(user.id)).map(toPartnerRestaurant);
  }

  async restaurant(userId: string, restaurantId: string) {
    const restaurant = await this.repository.findOwnedRestaurant(userId, restaurantId);
    if (!restaurant) throw new NotFoundException("Restaurant not found.");
    return toPartnerRestaurant(restaurant);
  }

  async createRestaurant(user: ApplicationIdentity, body: Record<string, unknown>) {
    const businessType = enumValue(body.businessType, businessTypes, "businessType");
    const displayName = text(body.displayName, "displayName");
    const merchant = await this.repository.ensureMerchant(user.id, user.displayName);
    const restaurant = await this.repository.createRestaurant(user.id, merchant.id, {
      businessType,
      displayName,
      description: optionalText(body.description, "description") ?? null,
      slug: slug(body.slug),
    });
    return toPartnerRestaurant(restaurant);
  }

  async updateRestaurant(userId: string, restaurantId: string, body: Record<string, unknown>) {
    const existing = await this.repository.findOwnedRestaurant(userId, restaurantId);
    if (!existing) throw new NotFoundException("Restaurant not found.");
    const values: Record<string, unknown> = {};
    if (body.displayName !== undefined) values.displayName = text(body.displayName, "displayName");
    if (body.description !== undefined)
      values.description = optionalText(body.description, "description");
    if (body.logoUrl !== undefined) values.logoUrl = optionalText(body.logoUrl, "logoUrl", 2048);
    if (body.coverImageUrl !== undefined)
      values.coverImageUrl = optionalText(body.coverImageUrl, "coverImageUrl", 2048);
    if (body.publicPhone !== undefined)
      values.publicPhone = optionalText(body.publicPhone, "publicPhone", 40);
    if (body.cuisines !== undefined) {
      if (
        !Array.isArray(body.cuisines) ||
        body.cuisines.length > 20 ||
        body.cuisines.some((item) => typeof item !== "string" || !item.trim())
      ) {
        throw new BadRequestException("cuisines must contain up to 20 non-empty names.");
      }
      values.cuisines = [...new Set(body.cuisines.map((item) => String(item).trim()))];
    }
    if (body.businessHours !== undefined) values.businessHours = businessHours(body.businessHours);
    if (body.minimumOrderMinor !== undefined)
      values.minimumOrderMinor = integer(body.minimumOrderMinor, "minimumOrderMinor");
    if (body.deliveryFeeMinor !== undefined)
      values.deliveryFeeMinor = integer(body.deliveryFeeMinor, "deliveryFeeMinor");
    if (body.deliveryEtaMin !== undefined)
      values.deliveryEtaMin = integer(body.deliveryEtaMin, "deliveryEtaMin");
    if (body.deliveryEtaMax !== undefined)
      values.deliveryEtaMax = integer(body.deliveryEtaMax, "deliveryEtaMax");
    if (body.deliveryRadiusKm !== undefined)
      values.deliveryRadiusKm = integer(body.deliveryRadiusKm, "deliveryRadiusKm", 1);
    if (values.deliveryRadiusKm !== undefined && Number(values.deliveryRadiusKm) > 100)
      throw new BadRequestException("deliveryRadiusKm must be 100 km or less.");
    if (body.operationalStatus !== undefined)
      values.operationalStatus = enumValue(
        body.operationalStatus,
        operationalStatuses,
        "operationalStatus",
      );
    if (body.publicationStatus !== undefined) {
      const publicationStatus = enumValue(
        body.publicationStatus,
        publicationStatuses,
        "publicationStatus",
      );
      if (publicationStatus === "PUBLISHED" && existing.approvalStatus !== "APPROVED") {
        throw new BadRequestException("Only an Admin-approved restaurant can be published.");
      }
      values.publicationStatus = publicationStatus;
    }
    if (body.approvalStatus !== undefined) {
      throw new BadRequestException("Partners cannot change restaurant approval status.");
    }
    const eventType =
      values.publicationStatus === "PUBLISHED"
        ? "RESTAURANT_PUBLISHED"
        : values.publicationStatus
          ? "RESTAURANT_UNPUBLISHED"
          : "RESTAURANT_PROFILE_CHANGED";
    const updated = await this.repository.updateOwnedRestaurant(
      userId,
      restaurantId,
      values,
      eventType,
    );
    if (!updated) throw new NotFoundException("Restaurant not found.");
    return toPartnerRestaurant(updated);
  }

  async submitRestaurant(userId: string, restaurantId: string) {
    const existing = await this.repository.findOwnedRestaurant(userId, restaurantId);
    if (!existing) throw new NotFoundException("Restaurant not found.");
    if (existing.approvalStatus !== "DRAFT" && existing.approvalStatus !== "REJECTED") {
      throw new BadRequestException("Only a draft or rejected application can be submitted.");
    }
    const updated = await this.repository.updateOwnedRestaurant(
      userId,
      restaurantId,
      { approvalStatus: "SUBMITTED", publicationStatus: "UNPUBLISHED" },
      "RESTAURANT_SUBMITTED_FOR_REVIEW",
    );
    if (!updated) throw new NotFoundException("Restaurant not found.");
    return toPartnerRestaurant(updated);
  }

  async menu(userId: string, restaurantId: string) {
    await this.restaurant(userId, restaurantId);
    const menu = await this.repository.ownedMenu(userId, restaurantId);
    return toPartnerMenu(menu.categories, menu.items);
  }

  async createCategory(userId: string, restaurantId: string, body: Record<string, unknown>) {
    await this.restaurant(userId, restaurantId);
    const category = await this.repository.createCategory(userId, restaurantId, {
      name: text(body.name, "name", 120),
      description: optionalText(body.description, "description", 500) ?? null,
      displayOrder:
        body.displayOrder === undefined ? 0 : integer(body.displayOrder, "displayOrder"),
    });
    if (!category) throw new NotFoundException("Restaurant menu not found.");
    return category;
  }

  async createItem(userId: string, restaurantId: string, body: Record<string, unknown>) {
    await this.restaurant(userId, restaurantId);
    const item = await this.repository.createItem(userId, restaurantId, {
      categoryId: text(body.categoryId, "categoryId", 80),
      name: text(body.name, "name", 160),
      description: optionalText(body.description, "description", 1000) ?? null,
      imageUrl: optionalText(body.imageUrl, "imageUrl", 2048) ?? null,
      priceMinor: integer(body.priceMinor, "priceMinor"),
      currency:
        body.currency === undefined ? "INR" : text(body.currency, "currency", 3).toUpperCase(),
      dietaryType: enumValue(body.dietaryType, dietaryTypes, "dietaryType"),
      servingUnit:
        body.servingUnit === undefined ? "PLATE" : enumValue(body.servingUnit, servingUnits, "servingUnit"),
      customizationOptions: customizationOptions(body.customizationOptions),
      availability:
        body.availability === undefined
          ? "AVAILABLE"
          : enumValue(body.availability, availabilities, "availability"),
      displayOrder:
        body.displayOrder === undefined ? 0 : integer(body.displayOrder, "displayOrder"),
    });
    if (!item) throw new NotFoundException("Menu category not found.");
    return item;
  }

  async updateCategory(userId: string, categoryId: string, body: Record<string, unknown>) {
    const values: Record<string, unknown> = {};
    if (body.name !== undefined) values.name = text(body.name, "name", 120);
    if (body.description !== undefined)
      values.description = optionalText(body.description, "description", 500);
    if (body.displayOrder !== undefined)
      values.displayOrder = integer(body.displayOrder, "displayOrder");
    if (body.publicationStatus !== undefined)
      values.publicationStatus = enumValue(
        body.publicationStatus,
        menuPublicationStatuses,
        "publicationStatus",
      );
    if (!Object.keys(values).length)
      throw new BadRequestException("No supported changes supplied.");
    const category = await this.repository.updateOwnedCategory(
      userId,
      categoryId,
      values,
      values.publicationStatus === "PUBLISHED"
        ? "MENU_CATEGORY_PUBLISHED"
        : values.publicationStatus === "DRAFT"
          ? "MENU_CATEGORY_UNPUBLISHED"
          : "MENU_CATEGORY_CHANGED",
    );
    if (!category) throw new NotFoundException("Menu category not found.");
    const { restaurantId: _, ...response } = category;
    return response;
  }

  async deleteCategory(userId: string, categoryId: string) {
    if (!(await this.repository.deleteOwnedCategory(userId, categoryId))) {
      throw new NotFoundException("Menu category not found.");
    }
    return { deleted: true };
  }

  async updateItem(userId: string, itemId: string, body: Record<string, unknown>) {
    const values: Record<string, unknown> = {};
    if (body.name !== undefined) values.name = text(body.name, "name", 160);
    if (body.description !== undefined)
      values.description = optionalText(body.description, "description", 1000);
    if (body.imageUrl !== undefined)
      values.imageUrl = optionalText(body.imageUrl, "imageUrl", 2048);
    if (body.priceMinor !== undefined) values.priceMinor = integer(body.priceMinor, "priceMinor");
    if (body.dietaryType !== undefined)
      values.dietaryType = enumValue(body.dietaryType, dietaryTypes, "dietaryType");
    if (body.servingUnit !== undefined)
      values.servingUnit = enumValue(body.servingUnit, servingUnits, "servingUnit");
    if (body.customizationOptions !== undefined)
      values.customizationOptions = customizationOptions(body.customizationOptions);
    if (body.availability !== undefined)
      values.availability = enumValue(body.availability, availabilities, "availability");
    if (body.publicationStatus !== undefined)
      values.publicationStatus = enumValue(
        body.publicationStatus,
        menuPublicationStatuses,
        "publicationStatus",
      );
    if (body.displayOrder !== undefined)
      values.displayOrder = integer(body.displayOrder, "displayOrder");
    if (!Object.keys(values).length)
      throw new BadRequestException("No supported changes supplied.");
    const eventType =
      values.publicationStatus === "PUBLISHED"
        ? "MENU_ITEM_PUBLISHED"
        : values.publicationStatus === "DRAFT"
          ? "MENU_ITEM_UNPUBLISHED"
          : "MENU_ITEM_CHANGED";
    const item = await this.repository.updateOwnedMenuItem(userId, itemId, values, eventType);
    if (!item) throw new NotFoundException("Menu item not found.");
    const { restaurantId: _, ...response } = item;
    return response;
  }

  async deleteItem(userId: string, itemId: string) {
    if (!(await this.repository.deleteOwnedMenuItem(userId, itemId))) {
      throw new NotFoundException("Menu item not found.");
    }
    return { deleted: true };
  }

  async locations(userId: string, restaurantId: string) {
    await this.restaurant(userId, restaurantId);
    return (await this.repository.ownedLocations(userId, restaurantId)).map(toPartnerLocation);
  }

  async createLocation(userId: string, restaurantId: string, body: Record<string, unknown>) {
    await this.restaurant(userId, restaurantId);
    const latitude =
      body.latitude === undefined || body.latitude === null ? null : Number(body.latitude);
    const longitude =
      body.longitude === undefined || body.longitude === null ? null : Number(body.longitude);
    if (latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) {
      throw new BadRequestException("latitude is invalid.");
    }
    if (
      longitude !== null &&
      (!Number.isFinite(longitude) || longitude < -180 || longitude > 180)
    ) {
      throw new BadRequestException("longitude is invalid.");
    }
    const location = await this.repository.createLocation(userId, restaurantId, {
      label: optionalText(body.label, "label", 80) ?? null,
      addressLine1: text(body.addressLine1, "addressLine1", 240),
      addressLine2: optionalText(body.addressLine2, "addressLine2", 240) ?? null,
      locality: optionalText(body.locality, "locality", 160) ?? null,
      city: text(body.city, "city", 120),
      region: text(body.region, "region", 120),
      postalCode: text(body.postalCode, "postalCode", 24),
      countryCode: text(body.countryCode, "countryCode", 2).toUpperCase(),
      latitude,
      longitude,
      placeId: optionalText(body.placeId, "placeId", 255) ?? null,
      isPrimary: body.isPrimary === true,
    });
    if (!location) throw new NotFoundException("Restaurant not found.");
    return toPartnerLocation(location);
  }
  async submitOnboarding(userId: string, restaurantId: string, body: Record<string, unknown>) {
    await this.restaurant(userId, restaurantId);
    const required = ["restaurantName", "ownerName", "phone", "city", "address", "cuisine", "fssaiNumber", "panNumber"] as const;
    const application: Record<string, unknown> = {};
    for (const field of required) application[field] = text(body[field], field, field === "address" ? 500 : 240);
    for (const field of ["gstNumber", "bankAccount", "ifsc", "restaurantPhotoName", "menuPhotoName", "fssaiDocumentName", "panDocumentName"] as const) {
      const value = optionalText(body[field], field, field === "bankAccount" ? 40 : 240);
      if (value !== undefined && value !== null) application[field] = value;
    }
    await this.repository.recordOnboardingApplication(userId, restaurantId, application);
    return { submitted: true as const };
  }

}

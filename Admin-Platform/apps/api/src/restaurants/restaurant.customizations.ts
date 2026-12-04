export type CustomizationSelectionType = "SINGLE" | "MULTIPLE";
export type CustomizationPublicationStatus = "DRAFT" | "PUBLISHED";

export interface MenuCustomizationOption {
  id: string;
  name: string;
  priceDeltaMinor: number;
  available: boolean;
  publicationStatus: CustomizationPublicationStatus;
}

export interface MenuCustomizationGroup {
  id: string;
  name: string;
  selectionType: CustomizationSelectionType;
  required: boolean;
  minimumSelections: number;
  maximumSelections: number;
  publicationStatus: CustomizationPublicationStatus;
  options: MenuCustomizationOption[];
}

export interface PublicMenuCustomizationOption {
  id: string;
  name: string;
  priceDeltaMinor: number;
  available: true;
}

export interface PublicMenuCustomizationGroup {
  id: string;
  name: string;
  selectionType: CustomizationSelectionType;
  required: boolean;
  minimumSelections: number;
  maximumSelections: number;
  options: PublicMenuCustomizationOption[];
}

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object.`);
  }
  return value as Record<string, unknown>;
}

function shortText(value: unknown, label: string, maximum = 80) {
  if (typeof value !== "string" || !value.trim() || value.trim().length > maximum) {
    throw new Error(`${label} must be a non-empty string of ${maximum} characters or fewer.`);
  }
  return value.trim();
}

function integer(value: unknown, label: string, minimum = 0) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum) {
    throw new Error(`${label} must be an integer of at least ${minimum}.`);
  }
  return value;
}

function publicationStatus(value: unknown, label: string): CustomizationPublicationStatus {
  if (value !== "DRAFT" && value !== "PUBLISHED") {
    throw new Error(`${label} must be DRAFT or PUBLISHED.`);
  }
  return value;
}

export function normalizeCustomizationOptions(value: unknown): MenuCustomizationGroup[] | null {
  if (value === null || value === undefined) return null;
  if (!Array.isArray(value) || value.length > 10) {
    throw new Error("customizationOptions must be an array of at most 10 groups.");
  }
  if (!value.length) return null;

  return value.map((rawGroup, groupIndex) => {
    const group = record(rawGroup, `customizationOptions[${groupIndex}]`);
    if (!Array.isArray(group.options) || group.options.length < 1 || group.options.length > 30) {
      throw new Error(`customizationOptions[${groupIndex}].options must contain 1 to 30 options.`);
    }
    const selectionType = group.selectionType;
    if (selectionType !== "SINGLE" && selectionType !== "MULTIPLE") {
      throw new Error(
        `customizationOptions[${groupIndex}].selectionType must be SINGLE or MULTIPLE.`,
      );
    }
    if (typeof group.required !== "boolean") {
      throw new Error(`customizationOptions[${groupIndex}].required must be a boolean.`);
    }
    const minimumSelections = integer(
      group.minimumSelections,
      `customizationOptions[${groupIndex}].minimumSelections`,
    );
    const maximumSelections = integer(
      group.maximumSelections,
      `customizationOptions[${groupIndex}].maximumSelections`,
      1,
    );
    if (minimumSelections > maximumSelections || maximumSelections > group.options.length) {
      throw new Error(
        `customizationOptions[${groupIndex}] selection limits must fit the option count.`,
      );
    }
    if (selectionType === "SINGLE" && maximumSelections !== 1) {
      throw new Error(`customizationOptions[${groupIndex}] SINGLE groups must select at most one.`);
    }
    if (group.required && minimumSelections < 1) {
      throw new Error(`customizationOptions[${groupIndex}] required groups need one selection.`);
    }

    return {
      id: shortText(group.id, `customizationOptions[${groupIndex}].id`),
      name: shortText(group.name, `customizationOptions[${groupIndex}].name`),
      selectionType,
      required: group.required,
      minimumSelections,
      maximumSelections,
      publicationStatus: publicationStatus(
        group.publicationStatus,
        `customizationOptions[${groupIndex}].publicationStatus`,
      ),
      options: group.options.map((rawOption, optionIndex) => {
        const option = record(
          rawOption,
          `customizationOptions[${groupIndex}].options[${optionIndex}]`,
        );
        if (typeof option.available !== "boolean") {
          throw new Error(
            `customizationOptions[${groupIndex}].options[${optionIndex}].available must be a boolean.`,
          );
        }
        return {
          id: shortText(
            option.id,
            `customizationOptions[${groupIndex}].options[${optionIndex}].id`,
          ),
          name: shortText(
            option.name,
            `customizationOptions[${groupIndex}].options[${optionIndex}].name`,
          ),
          priceDeltaMinor: integer(
            option.priceDeltaMinor,
            `customizationOptions[${groupIndex}].options[${optionIndex}].priceDeltaMinor`,
          ),
          available: option.available,
          publicationStatus: publicationStatus(
            option.publicationStatus,
            `customizationOptions[${groupIndex}].options[${optionIndex}].publicationStatus`,
          ),
        };
      }),
    };
  });
}

export function toPublicCustomizationOptions(value: unknown, _basePriceMinor?: number): PublicMenuCustomizationGroup[] {
  let groups: MenuCustomizationGroup[] | null;
  try {
    groups = normalizeCustomizationOptions(value);
  } catch {
    return [];
  }

  const publicGroups = (groups ?? []).flatMap((group) => {
    if (group.publicationStatus !== "PUBLISHED") return [];
    const options = group.options
      .filter((option) => option.publicationStatus === "PUBLISHED" && option.available)
      .map((option) => ({
        id: option.id,
        name: option.name,
        priceDeltaMinor: option.priceDeltaMinor,
        available: true as const,
      }));
    if (!options.length) return [];
    const maximumSelections = Math.min(group.maximumSelections, options.length);
    const minimumSelections = Math.min(group.minimumSelections, maximumSelections);
    return [
      {
        id: group.id,
        name: group.name,
        selectionType: group.selectionType,
        required: group.required && minimumSelections > 0,
        minimumSelections,
        maximumSelections,
        options,
      },
    ];
  });
  return publicGroups.map((group) => ({
    id: group.id,
    name: group.name,
    selectionType: group.selectionType,
    required: group.required,
    minimumSelections: group.minimumSelections,
    maximumSelections: group.maximumSelections,
    options: group.options.map((option) => ({ id: option.id, name: option.name, priceDeltaMinor: option.priceDeltaMinor, available: true as const })),
  }));
}

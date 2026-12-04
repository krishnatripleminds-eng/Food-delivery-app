import { describe, expect, it } from "vitest";
import {
  normalizeCustomizationOptions,
  toPublicCustomizationOptions,
} from "./restaurant.customizations";

const customizationOptions = [
  {
    id: "spice",
    name: "Spice level",
    selectionType: "SINGLE",
    required: true,
    minimumSelections: 1,
    maximumSelections: 1,
    publicationStatus: "PUBLISHED",
    options: [
      {
        id: "mild",
        name: "Mild",
        priceDeltaMinor: 0,
        available: true,
        publicationStatus: "PUBLISHED",
      },
      {
        id: "hot",
        name: "Hot",
        priceDeltaMinor: 2500,
        available: false,
        publicationStatus: "PUBLISHED",
      },
      {
        id: "secret",
        name: "Secret",
        priceDeltaMinor: 5000,
        available: true,
        publicationStatus: "DRAFT",
      },
    ],
  },
  {
    id: "private-group",
    name: "Private group",
    selectionType: "MULTIPLE",
    required: false,
    minimumSelections: 0,
    maximumSelections: 1,
    publicationStatus: "DRAFT",
    options: [
      {
        id: "private-option",
        name: "Private option",
        priceDeltaMinor: 0,
        available: true,
        publicationStatus: "PUBLISHED",
      },
    ],
  },
] as const;

describe("menu customization validation", () => {
  it("normalizes the complete partner-managed shape", () => {
    expect(normalizeCustomizationOptions(customizationOptions)).toEqual(customizationOptions);
  });

  it("projects only published groups and published, available options", () => {
    expect(toPublicCustomizationOptions(customizationOptions)).toEqual([
      {
        id: "spice",
        name: "Spice level",
        selectionType: "SINGLE",
        required: true,
        minimumSelections: 1,
        maximumSelections: 1,
        options: [{ id: "mild", name: "Mild", priceDeltaMinor: 0, available: true }],
      },
    ]);
  });

  it("rejects invalid selection limits", () => {
    expect(() =>
      normalizeCustomizationOptions([
        {
          ...customizationOptions[0],
          maximumSelections: 3,
          options: [customizationOptions[0].options[0]],
        },
      ]),
    ).toThrow("selection limits must fit the option count");
  });

  it("does not leak legacy or malformed customization data", () => {
    expect(toPublicCustomizationOptions([{ name: "Spice", values: ["Mild"] }])).toEqual([]);
  });
});

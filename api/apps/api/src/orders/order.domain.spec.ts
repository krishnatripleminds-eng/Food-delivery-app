import { BadRequestException, ConflictException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import type { MenuCustomizationGroup } from "../restaurants/restaurant.customizations";
import { assertOrderTransition, validateOrderCustomizations } from "./order.domain";

const groups: MenuCustomizationGroup[] = [
  {
    id: "size",
    name: "Size",
    selectionType: "SINGLE",
    required: true,
    minimumSelections: 1,
    maximumSelections: 1,
    publicationStatus: "PUBLISHED",
    options: [
      {
        id: "large",
        name: "Large",
        priceDeltaMinor: 5000,
        available: true,
        publicationStatus: "PUBLISHED",
      },
      {
        id: "staff",
        name: "Staff",
        priceDeltaMinor: 0,
        available: true,
        publicationStatus: "DRAFT",
      },
    ],
  },
];

describe("order domain", () => {
  it("snapshots only valid published and available customization options", () => {
    expect(
      validateOrderCustomizations(groups, [{ groupId: "size", optionIds: ["large"] }]),
    ).toEqual([
      {
        groupId: "size",
        groupName: "Size",
        optionId: "large",
        optionName: "Large",
        priceDeltaMinor: 5000,
      },
    ]);
  });

  it("rejects missing required and draft customization options", () => {
    expect(() => validateOrderCustomizations(groups, [])).toThrow(BadRequestException);
    expect(() =>
      validateOrderCustomizations(groups, [{ groupId: "size", optionIds: ["staff"] }]),
    ).toThrow(BadRequestException);
  });

  it("enforces the restaurant lifecycle transitions", () => {
    expect(() => assertOrderTransition("PLACED", "ACCEPTED")).not.toThrow();
    expect(() => assertOrderTransition("ACCEPTED", "PREPARING")).not.toThrow();
    expect(() => assertOrderTransition("PREPARING", "READY_FOR_PICKUP")).not.toThrow();
    expect(() => assertOrderTransition("PREPARING", "CANCELLED")).not.toThrow();
    expect(() => assertOrderTransition("READY_FOR_PICKUP", "ACCEPTED")).toThrow(ConflictException);
  });
});

import { describe, expect, it } from "vitest";
import { mockMerchantMenus } from "@/data/mock/merchant-details";
import {
  changeQuantity,
  defaultMerchantMenuQuery,
  filterMerchantMenu,
  hasRequiredCustomizations,
  itemSubtotalMinor,
  menuSections,
  merchantMenuStateToSearchParams,
  parseMerchantMenuQuery,
  toggleCustomizationOption,
} from "@/features/merchant/merchant-menu-state";

const pizzaMenu = mockMerchantMenus["merchant-stone-oven"];

function required<T>(value: T | undefined, label: string): T {
  if (!value) throw new Error(`Missing test fixture: ${label}`);
  return value;
}

const pizza = required(
  pizzaMenu?.items.find((item) => item.name === "Wood-fired Margherita"),
  "Wood-fired Margherita",
);

describe("merchant menu state", () => {
  it("maps category, dietary, and search URL state", () => {
    const parsed = parseMerchantMenuQuery(
      new URLSearchParams("category=pizza&diet=veg&search=mushroom"),
    );
    expect(parsed).toEqual({
      category: "pizza",
      dietary: "VEG",
      search: "mushroom",
      simulateError: undefined,
    });
    expect(merchantMenuStateToSearchParams(parsed).toString()).toContain("category=pizza");
    expect(merchantMenuStateToSearchParams(parsed).toString()).toContain("diet=veg");
  });

  it("searches item names, descriptions, and categories", () => {
    expect(
      filterMerchantMenu(pizzaMenu?.items ?? [], {
        ...defaultMerchantMenuQuery,
        search: "mushroom",
      }).map((item) => item.name),
    ).toContain("Truffle Mushroom Pizza");
    expect(
      filterMerchantMenu(pizzaMenu?.items ?? [], {
        ...defaultMerchantMenuQuery,
        search: "pizza",
      }).map((item) => item.name),
    ).toContain("Wood-fired Margherita");
  });

  it("filters Veg, Non-Veg, and clears dietary filtering", () => {
    const items = pizzaMenu?.items ?? [];
    expect(
      filterMerchantMenu(items, { ...defaultMerchantMenuQuery, dietary: "VEG" }).every(
        (item) => item.foodType === "VEG",
      ),
    ).toBe(true);
    expect(
      filterMerchantMenu(items, { ...defaultMerchantMenuQuery, dietary: "NON_VEG" }).every(
        (item) => item.foodType === "NON_VEG",
      ),
    ).toBe(true);
    expect(filterMerchantMenu(items, defaultMerchantMenuQuery)).toHaveLength(items.length);
  });

  it("selects a generated menu category", () => {
    const sections = menuSections(pizzaMenu?.categories ?? [], pizzaMenu?.items ?? [], {
      ...defaultMerchantMenuQuery,
      category: "pizza",
    });
    expect(sections).toHaveLength(1);
    expect(sections[0]?.id).toBe("pizza");
    expect(sections[0]?.items.every((item) => item.categoryId === "pizza")).toBe(true);
  });

  it("places explicitly popular items in a Popular section", () => {
    const sections = menuSections(
      pizzaMenu?.categories ?? [],
      pizzaMenu?.items ?? [],
      defaultMerchantMenuQuery,
    );
    expect(sections[0]?.id).toBe("popular");
    expect(sections[0]?.items.every((item) => item.isPopular)).toBe(true);
  });

  it("supports single-select and multi-select customizations", () => {
    expect(pizza).toBeDefined();
    const size = required(
      pizza.customizationGroups.find((group) => group.selectionType === "SINGLE"),
      "pizza size group",
    );
    const extras = required(
      pizza.customizationGroups.find((group) => group.selectionType === "MULTIPLE"),
      "pizza extras group",
    );
    let selections = toggleCustomizationOption({}, size, "medium");
    selections = toggleCustomizationOption(selections, size, "large");
    expect(selections[size.id]).toEqual(["large"]);
    selections = toggleCustomizationOption(selections, extras, "extra-cheese");
    expect(selections[extras.id]).toContain("extra-cheese");
    expect(hasRequiredCustomizations(pizza.customizationGroups, selections)).toBe(true);
  });

  it("calculates customization quantity and subtotal preview", () => {
    const size = required(pizza.customizationGroups[0], "pizza size group");
    const selections = toggleCustomizationOption({}, size, "medium");
    expect(changeQuantity(1, -1)).toBe(1);
    expect(changeQuantity(1, 1)).toBe(2);
    expect(itemSubtotalMinor(pizza, selections, 2)).toBe((pizza.priceMinor + 12000) * 2);
  });
});

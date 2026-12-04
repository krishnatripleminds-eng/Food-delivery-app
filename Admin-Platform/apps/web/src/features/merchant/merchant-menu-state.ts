import type { DietaryFilter } from "@/types/discovery";
import type {
  CustomizationGroup,
  CustomizationSelections,
  MenuCategory,
  MenuItem,
  MerchantMenuQueryState,
} from "@/types/merchant-detail";

type QuerySource = URLSearchParams | Record<string, string | string[] | undefined>;

function read(source: QuerySource, key: string) {
  const value = source instanceof URLSearchParams ? source.get(key) : source[key];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

export const defaultMerchantMenuQuery: MerchantMenuQueryState = {
  category: "",
  dietary: "ALL",
  search: "",
};

export const automaticPortionGroupId = "__portion";

export function automaticPortionGroup(item: MenuItem): CustomizationGroup {
  const basePrice = Math.max(0, Math.trunc(item.priceMinor));
  return {
    id: automaticPortionGroupId,
    name: "Portion",
    selectionType: "SINGLE",
    required: false,
    minimumSelections: 0,
    maximumSelections: 1,
    options: [
      { id: "portion-half", name: "Half plate", priceDeltaMinor: -Math.round(basePrice / 2), available: true },
      { id: "portion-full", name: "Full plate", priceDeltaMinor: 0, available: true },
      { id: "portion-extra", name: "Extra plate", priceDeltaMinor: basePrice, available: true },
    ],
  };
}

export function customizationGroupsForItem(item: MenuItem) {
  return item.customizationGroups.some((group) => group.id === automaticPortionGroupId)
    ? item.customizationGroups
    : [automaticPortionGroup(item), ...item.customizationGroups];
}

export function parseMerchantMenuQuery(source: QuerySource): MerchantMenuQueryState {
  const diet = read(source, "diet").toLocaleLowerCase();
  const dietary: DietaryFilter = diet === "veg" ? "VEG" : diet === "non-veg" ? "NON_VEG" : "ALL";
  return {
    category: read(source, "category"),
    dietary,
    search: read(source, "search"),
    simulateError: read(source, "error") === "1" || undefined,
  };
}

export function merchantMenuStateToSearchParams(state: MerchantMenuQueryState) {
  const params = new URLSearchParams();
  if (state.category) params.set("category", state.category);
  if (state.dietary === "VEG") params.set("diet", "veg");
  if (state.dietary === "NON_VEG") params.set("diet", "non-veg");
  if (state.search) params.set("search", state.search);
  if (state.simulateError) params.set("error", "1");
  return params;
}

export function filterMerchantMenu(items: MenuItem[], state: MerchantMenuQueryState) {
  const search = state.search.trim().toLocaleLowerCase();
  return items.filter((item) => {
    const searchable =
      `${item.name} ${item.description} ${item.categoryId.replaceAll("-", " ")}`.toLocaleLowerCase();
    return (
      (!state.category || state.category === "popular" || item.categoryId === state.category) &&
      (state.dietary === "ALL" || item.foodType === state.dietary) &&
      searchable.includes(search)
    );
  });
}

export function menuSections(
  categories: MenuCategory[],
  items: MenuItem[],
  state: MerchantMenuQueryState,
) {
  const filtered = filterMerchantMenu(items, state);
  const popular = filtered.filter((item) => item.isPopular);
  const categorySections = categories
    .map((category) => ({
      id: category.id,
      name: category.name,
      items: filtered.filter((item) => item.categoryId === category.id),
    }))
    .filter((section) => section.items.length);

  return state.category
    ? state.category === "popular"
      ? popular.length
        ? [{ id: "popular", name: "Popular", items: popular }]
        : []
      : categorySections
    : [
        ...(popular.length ? [{ id: "popular", name: "Popular", items: popular }] : []),
        ...categorySections,
      ];
}

export function toggleCustomizationOption(
  selections: CustomizationSelections,
  group: CustomizationGroup,
  optionId: string,
): CustomizationSelections {
  const current = selections[group.id] ?? [];
  if (group.selectionType === "SINGLE") return { ...selections, [group.id]: [optionId] };
  if (current.includes(optionId)) {
    return { ...selections, [group.id]: current.filter((id) => id !== optionId) };
  }
  if (current.length >= group.maximumSelections) return selections;
  return { ...selections, [group.id]: [...current, optionId] };
}

export function hasRequiredCustomizations(
  groups: CustomizationGroup[],
  selections: CustomizationSelections,
) {
  return groups.every(
    (group) => !group.required || (selections[group.id]?.length ?? 0) >= group.minimumSelections,
  );
}

export function customizationDeltaMinor(
  groups: CustomizationGroup[],
  selections: CustomizationSelections,
) {
  return groups.reduce(
    (total, group) =>
      total +
      group.options
        .filter((option) => selections[group.id]?.includes(option.id))
        .reduce((sum, option) => sum + option.priceDeltaMinor, 0),
    0,
  );
}

export function itemSubtotalMinor(
  item: MenuItem,
  selections: CustomizationSelections,
  quantity: number,
) {
  return (
    (item.priceMinor + customizationDeltaMinor(item.customizationGroups, selections)) * quantity
  );
}

export function changeQuantity(quantity: number, change: -1 | 1) {
  return Math.max(1, Math.min(20, quantity + change));
}

import {
  type DietaryFilter,
  type DiscoveryQueryState,
  type DiscoverySort,
  dietaryFilters,
  discoverySorts,
} from "@/types/discovery";

export const defaultDiscoveryState: DiscoveryQueryState = {
  query: "",
  category: "",
  dietary: "ALL",
  sort: "RECOMMENDED",
  openNow: false,
  freeDelivery: false,
  cuisines: [],
  priceLevels: [],
  location: "Indiranagar, Bengaluru",
};

type QuerySource = URLSearchParams | Record<string, string | string[] | undefined>;

function read(source: QuerySource, key: string) {
  const value = source instanceof URLSearchParams ? source.get(key) : source[key];
  return Array.isArray(value) ? (value[0] ?? "") : (value ?? "");
}

function readAll(source: QuerySource, key: string) {
  if (source instanceof URLSearchParams) return source.getAll(key);
  const value = source[key];
  return Array.isArray(value) ? value : value ? [value] : [];
}

export function parseDiscoveryQuery(source: QuerySource): DiscoveryQueryState {
  const dietValue = read(source, "diet").toLocaleLowerCase();
  const dietary: DietaryFilter =
    dietValue === "veg" ? "VEG" : dietValue === "non-veg" ? "NON_VEG" : "ALL";
  const sortValue = read(source, "sort").toLocaleUpperCase().replaceAll("-", "_");
  const sort = discoverySorts.includes(sortValue as DiscoverySort)
    ? (sortValue as DiscoverySort)
    : "RECOMMENDED";
  const rating = Number(read(source, "rating"));
  const eta = Number(read(source, "eta"));
  const priceLevels = readAll(source, "price")
    .flatMap((value) => value.split(","))
    .map(Number)
    .filter((value): value is 1 | 2 | 3 | 4 => [1, 2, 3, 4].includes(value));

  return {
    query: read(source, "query"),
    category: read(source, "category"),
    dietary: dietaryFilters.includes(dietary) ? dietary : "ALL",
    sort,
    openNow: read(source, "filter").split(",").includes("open"),
    freeDelivery: read(source, "filter").split(",").includes("free-delivery"),
    minimumRating: rating === 4 || rating === 4.5 ? rating : undefined,
    maximumDeliveryMinutes: eta === 30 || eta === 45 ? eta : undefined,
    cuisines: readAll(source, "cuisine")
      .flatMap((value) => value.split(","))
      .filter(Boolean),
    priceLevels: Array.from(new Set(priceLevels)),
    location: read(source, "location") || defaultDiscoveryState.location,
    simulateError: read(source, "error") === "1" || undefined,
  };
}

export function discoveryStateToSearchParams(state: DiscoveryQueryState) {
  const params = new URLSearchParams();
  if (state.query) params.set("query", state.query);
  if (state.category) params.set("category", state.category);
  if (state.dietary === "VEG") params.set("diet", "veg");
  if (state.dietary === "NON_VEG") params.set("diet", "non-veg");
  if (state.sort !== "RECOMMENDED") params.set("sort", state.sort.toLocaleLowerCase());
  const filters = [state.openNow ? "open" : "", state.freeDelivery ? "free-delivery" : ""].filter(
    Boolean,
  );
  if (filters.length) params.set("filter", filters.join(","));
  if (state.minimumRating) params.set("rating", String(state.minimumRating));
  if (state.maximumDeliveryMinutes) params.set("eta", String(state.maximumDeliveryMinutes));
  if (state.cuisines.length) params.set("cuisine", state.cuisines.join(","));
  if (state.priceLevels.length) params.set("price", state.priceLevels.join(","));
  if (state.location !== defaultDiscoveryState.location) params.set("location", state.location);
  if (state.simulateError) params.set("error", "1");
  return params;
}

export function resetDiscoveryFilters(state: DiscoveryQueryState): DiscoveryQueryState {
  return { ...defaultDiscoveryState, location: state.location };
}

import type { DiscoveryQueryState, DiscoverySort } from "@/types/discovery";

interface DiscoveryFilterPanelProps {
  state: DiscoveryQueryState;
  availableCuisines: string[];
  onChange: (next: DiscoveryQueryState) => void;
  onReset: () => void;
}

const preferredCuisines = [
  "Indian",
  "Chinese",
  "Pizza",
  "Burgers",
  "South Indian",
  "Desserts",
  "Beverages",
  "Fast Food",
];

const sortOptions: Array<{ value: DiscoverySort; label: string }> = [
  { value: "RECOMMENDED", label: "Recommended" },
  { value: "RATING", label: "Rating" },
  { value: "DELIVERY_TIME", label: "Delivery time" },
  { value: "DISTANCE", label: "Distance" },
  { value: "PRICE", label: "Price" },
];

function Choice({
  checked,
  label,
  onChange,
  type = "checkbox",
  name,
}: {
  checked: boolean;
  label: string;
  onChange: () => void;
  type?: "checkbox" | "radio";
  name?: string;
}) {
  return (
    <label className="discovery-choice">
      <input checked={checked} name={name} onChange={onChange} type={type} />
      <span>{label}</span>
    </label>
  );
}

export function DiscoveryFilterPanel({
  state,
  availableCuisines,
  onChange,
  onReset,
}: DiscoveryFilterPanelProps) {
  const cuisines = [
    ...preferredCuisines.filter((item) => availableCuisines.includes(item)),
    ...availableCuisines.filter((item) => !preferredCuisines.includes(item)),
  ];
  const activeFilterCount =
    Number(state.openNow) +
    Number(state.freeDelivery) +
    Number(Boolean(state.minimumRating)) +
    Number(Boolean(state.maximumDeliveryMinutes)) +
    state.cuisines.length +
    state.priceLevels.length;

  function toggleCuisine(cuisine: string) {
    onChange({
      ...state,
      cuisines: state.cuisines.includes(cuisine)
        ? state.cuisines.filter((item) => item !== cuisine)
        : [...state.cuisines, cuisine],
    });
  }

  function togglePrice(price: 1 | 2 | 3 | 4) {
    onChange({
      ...state,
      priceLevels: state.priceLevels.includes(price)
        ? state.priceLevels.filter((item) => item !== price)
        : [...state.priceLevels, price],
    });
  }

  const filterFields = (
    <>
      <fieldset>
        <legend>Availability</legend>
        <Choice
          checked={state.openNow}
          label="Open now"
          onChange={() => onChange({ ...state, openNow: !state.openNow })}
        />
        <Choice
          checked={state.freeDelivery}
          label="Free delivery"
          onChange={() => onChange({ ...state, freeDelivery: !state.freeDelivery })}
        />
      </fieldset>
      <fieldset>
        <legend>Rating</legend>
        <Choice
          checked={!state.minimumRating}
          label="Any rating"
          name="rating"
          onChange={() => onChange({ ...state, minimumRating: undefined })}
          type="radio"
        />
        {[4, 4.5].map((rating) => (
          <Choice
            checked={state.minimumRating === rating}
            key={rating}
            label={`${rating.toFixed(1)}+`}
            name="rating"
            onChange={() => onChange({ ...state, minimumRating: rating as 4 | 4.5 })}
            type="radio"
          />
        ))}
      </fieldset>
      <fieldset>
        <legend>Delivery time</legend>
        <Choice
          checked={!state.maximumDeliveryMinutes}
          label="Any time"
          name="eta"
          onChange={() => onChange({ ...state, maximumDeliveryMinutes: undefined })}
          type="radio"
        />
        {[30, 45].map((minutes) => (
          <Choice
            checked={state.maximumDeliveryMinutes === minutes}
            key={minutes}
            label={`Under ${minutes} min`}
            name="eta"
            onChange={() => onChange({ ...state, maximumDeliveryMinutes: minutes as 30 | 45 })}
            type="radio"
          />
        ))}
      </fieldset>
      <fieldset>
        <legend>Cuisine</legend>
        <div className="discovery-filter-scroll">
          {cuisines.map((cuisine) => (
            <Choice
              checked={state.cuisines.includes(cuisine)}
              key={cuisine}
              label={cuisine}
              onChange={() => toggleCuisine(cuisine)}
            />
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>Price level</legend>
        <div className="price-filter">
          {([1, 2, 3, 4] as const).map((price) => (
            <button
              aria-pressed={state.priceLevels.includes(price)}
              key={price}
              onClick={() => togglePrice(price)}
              type="button"
            >
              {"₹".repeat(price)}
            </button>
          ))}
        </div>
      </fieldset>
    </>
  );

  return (
    <>
      <aside className="discovery-filter-panel" aria-label="Discovery filters">
        <div className="discovery-filter-panel__heading">
          <h2>Filters</h2>
          <button onClick={onReset} type="button">
            Reset
          </button>
        </div>
        {filterFields}
      </aside>
      <div className="discovery-mobile-controls">
        <label className="discovery-mobile-sort">
          <span>Sort</span>
          <select
            aria-label="Sort restaurants"
            onChange={(event) => onChange({ ...state, sort: event.target.value as DiscoverySort })}
            value={state.sort}
          >
            {sortOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <details className="discovery-mobile-filter">
          <summary>Filters{activeFilterCount ? ` (${activeFilterCount})` : ""}</summary>
          <div className="discovery-mobile-filter__body">
            <button className="filter-reset" onClick={onReset} type="button">
              Reset filters
            </button>
            {filterFields}
          </div>
        </details>
        <button
          aria-pressed={state.openNow}
          className="mobile-filter-chip"
          onClick={() => onChange({ ...state, openNow: !state.openNow })}
          type="button"
        >
          Open now
        </button>
        <button
          aria-pressed={state.freeDelivery}
          className="mobile-filter-chip"
          onClick={() => onChange({ ...state, freeDelivery: !state.freeDelivery })}
          type="button"
        >
          Free delivery
        </button>
      </div>
    </>
  );
}

export function DiscoverySortControl({
  state,
  onChange,
}: Pick<DiscoveryFilterPanelProps, "state" | "onChange">) {
  return (
    <label className="discovery-sort">
      <span>Sort by</span>
      <select
        aria-label="Sort restaurants"
        onChange={(event) => onChange({ ...state, sort: event.target.value as DiscoverySort })}
        value={state.sort}
      >
        {sortOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

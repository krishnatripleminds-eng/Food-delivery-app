import { DietaryToggle } from "@/features/discovery/components/dietary-toggle";
import type { DietaryFilter } from "@/types/discovery";

export type DiscoverySort = "RECOMMENDED" | "FASTEST" | "RATING";

interface DiscoveryControlsProps {
  dietary: DietaryFilter;
  onDietaryChange: (value: DietaryFilter) => void;
  sort: DiscoverySort;
  onSortChange: (value: DiscoverySort) => void;
  freeDeliveryOnly: boolean;
  onFreeDeliveryChange: (value: boolean) => void;
  openOnly: boolean;
  onOpenOnlyChange: (value: boolean) => void;
}

export function DiscoveryControls({
  dietary,
  onDietaryChange,
  sort,
  onSortChange,
  freeDeliveryOnly,
  onFreeDeliveryChange,
  openOnly,
  onOpenOnlyChange,
}: DiscoveryControlsProps) {
  return (
    <section className="discovery-controls" aria-label="Restaurant filters">
      <DietaryToggle compact onChange={onDietaryChange} value={dietary} />
      <button
        aria-pressed={freeDeliveryOnly}
        className="filter-chip"
        onClick={() => onFreeDeliveryChange(!freeDeliveryOnly)}
        type="button"
      >
        Free delivery
      </button>
      <button
        aria-pressed={openOnly}
        className="filter-chip"
        onClick={() => onOpenOnlyChange(!openOnly)}
        type="button"
      >
        Open now
      </button>
      <label className="sort-control">
        <span>Sort</span>
        <select
          aria-label="Sort restaurants"
          onChange={(event) => onSortChange(event.target.value as DiscoverySort)}
          value={sort}
        >
          <option value="RECOMMENDED">Recommended</option>
          <option value="FASTEST">Fastest delivery</option>
          <option value="RATING">Top rated</option>
        </select>
      </label>
    </section>
  );
}

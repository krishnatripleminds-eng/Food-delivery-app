import type { DietaryFilter } from "@/types/discovery";

interface DietaryToggleProps {
  value: DietaryFilter;
  onChange: (value: DietaryFilter) => void;
  compact?: boolean;
}

export function DietaryToggle({ value, onChange, compact = false }: DietaryToggleProps) {
  const isVeg = value === "VEG";
  const toggle = () => onChange(isVeg ? "ALL" : "VEG");
  return (
    <button
      aria-pressed={isVeg}
      aria-label={isVeg ? "Veg mode enabled. Switch to all" : "All mode enabled. Switch to veg"}
      className={`${compact ? "dietary-toggle dietary-toggle--compact" : "dietary-toggle"} ${isVeg ? "dietary-toggle--veg-active" : "dietary-toggle--all-active"}`}
      onClick={toggle}
      type="button"
    >
      <span className="dietary-toggle__label">Veg mode</span>
      <span aria-hidden="true" className="dietary-toggle__switch">
        <span aria-hidden="true" className="dietary-toggle__knob" />
      </span>
    </button>
  );
}

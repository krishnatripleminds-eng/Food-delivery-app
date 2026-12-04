import { useMemo, useState, type FormEvent } from "react";
import { SearchIcon } from "@/components/ui/icons";

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: (submittedValue?: string) => void;
  suggestions?: string[];
  compact?: boolean;
  id: string;
}

const popularSearches = ["Pizza", "Burger", "Biryani", "Dosa", "Desserts"];

export function SearchBar({ value, onChange, onSubmit, suggestions = [], compact = false, id }: SearchBarProps) {
  const [focused, setFocused] = useState(false);
  const matchingSuggestions = useMemo(() => {
    const query = value.trim().toLocaleLowerCase();
    if (!query) return [];
    return Array.from(new Set([...suggestions, ...popularSearches]))
      .filter((item) => item.toLocaleLowerCase().includes(query) && item.toLocaleLowerCase() !== query)
      .slice(0, 6);
  }, [suggestions, value]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFocused(false);
    onSubmit?.(value);
  }

  return (
    <form
      className={compact ? "search-bar search-bar--compact" : "search-bar"}
      onSubmit={handleSubmit}
    >
      <label className="sr-only" htmlFor={id}>
        Search restaurants, dishes, or cuisines
      </label>
      <SearchIcon className="search-bar__icon" />
      <input
        autoComplete="off"
        id={id}
        aria-controls={`${id}-suggestions`}
        aria-expanded={focused && matchingSuggestions.length > 0}
        onFocus={() => setFocused(true)}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Search restaurants, dishes, or cuisines"
        type="search"
        value={value}
      />
      {focused && matchingSuggestions.length ? (
        <div className="search-bar__suggestions" id={`${id}-suggestions`} role="listbox">
          {matchingSuggestions.map((suggestion) => (
            <button
              key={suggestion}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => {
                onChange(suggestion);
                setFocused(false);
                onSubmit?.(suggestion);
              }}
              role="option"
              type="button"
            >
              <SearchIcon aria-hidden="true" />
              <span>{suggestion}</span>
            </button>
          ))}
        </div>
      ) : null}
      {!compact ? (
        <button className="button button--primary search-bar__submit" type="submit">
          Search
        </button>
      ) : null}
    </form>
  );
}

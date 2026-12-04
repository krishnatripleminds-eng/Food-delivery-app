import { RemoteImage } from "@/components/ui/remote-image";
import type { Category } from "@/types/discovery";

interface CategoryCardProps {
  category: Category;
  onSelect: (query: string) => void;
}

export function CategoryCard({ category, onSelect }: CategoryCardProps) {
  return (
    <button className="category-card" onClick={() => onSelect(category.query)} type="button">
      <span className="category-card__media">
        <RemoteImage alt={category.imageAlt} fill sizes="120px" src={category.image} />
      </span>
      <span className="category-card__content">
        <strong>{category.name}</strong>
        <span>{category.description}</span>
      </span>
    </button>
  );
}

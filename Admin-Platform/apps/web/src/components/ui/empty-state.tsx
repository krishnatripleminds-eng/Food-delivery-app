import { SearchIcon } from "@/components/ui/icons";

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="empty-state" role="status">
      <span className="empty-state__icon">
        <SearchIcon />
      </span>
      <h3>{title}</h3>
      <p>{description}</p>
      {actionLabel ? (
        <button className="button button--secondary" onClick={onAction} type="button">
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

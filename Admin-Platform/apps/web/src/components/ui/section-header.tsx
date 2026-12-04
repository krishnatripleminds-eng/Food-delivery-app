import Link from "next/link";
import { ArrowRightIcon } from "@/components/ui/icons";

interface SectionHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionHref?: string;
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  actionLabel,
  onAction,
  actionHref,
}: SectionHeaderProps) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
        <h2>{title}</h2>
        {description ? <p className="section-heading__description">{description}</p> : null}
      </div>
      {actionLabel && actionHref ? (
        <Link className="text-action" href={actionHref}>
          {actionLabel}
          <ArrowRightIcon />
        </Link>
      ) : actionLabel ? (
        <button className="text-action" onClick={onAction} type="button">
          {actionLabel}
          <ArrowRightIcon />
        </button>
      ) : null}
    </div>
  );
}

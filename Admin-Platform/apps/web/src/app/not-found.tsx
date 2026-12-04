import Link from "next/link";
import { ArrowLeftIcon, SearchIcon } from "@/components/ui/icons";

export default function NotFound() {
  return (
    <div className="not-found">
      <div className="not-found__inner">
        <h1 className="not-found__code">404</h1>
        <h2 className="not-found__title">Page not found</h2>
        <p className="not-found__description">
          We couldn't find the page you're looking for. It might have been moved or doesn't exist.
        </p>
        <div className="not-found__actions">
          <Link className="button button--primary" href="/">
            <ArrowLeftIcon width="18" height="18" />
            Back to home
          </Link>
          <Link className="button button--secondary" href="/discover">
            <SearchIcon width="18" height="18" />
            Explore restaurants
          </Link>
        </div>
        <p className="not-found__hint">
          Or <Link href="/discover">browse restaurants</Link> near you.
        </p>
      </div>
    </div>
  );
}

export const metadata = {
  title: "Page not found | Mealora",
  description: "The page you're looking for doesn't exist or has been moved.",
};
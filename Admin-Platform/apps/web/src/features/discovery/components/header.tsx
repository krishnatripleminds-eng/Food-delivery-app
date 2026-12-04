"use client";

import { AnimatePresence, motion, useMotionValueEvent, useScroll } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BagIcon, MenuIcon, XIcon } from "@/components/ui/icons";
import { publicConfig } from "@/config/public-config";
import { AuthEntryDialog } from "@/features/discovery/components/auth-entry-dialog";
import { DietaryToggle } from "@/features/discovery/components/dietary-toggle";
import { LocationSelector } from "@/features/discovery/components/location-selector";
import { SearchBar } from "@/features/discovery/components/search-bar";
import { formatCartMoney } from "@/services/cart-service";
import { useCart } from "@/state/cart-state";
import type { DietaryFilter } from "@/types/discovery";

interface HeaderProps {
  location: string;
  onLocationChange: (value: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  dietary: DietaryFilter;
  onDietaryChange: (value: DietaryFilter) => void;
  homeHref?: string;
  onSearchSubmit?: (submittedValue?: string) => void;
  searchSuggestions?: string[];
}

type ManagedHeaderItem = {
  label: string | null;
  destination: string | null;
  displayOrder: number;
};

export function Header({
  location,
  onLocationChange,
  query,
  onQueryChange,
  dietary,
  onDietaryChange,
  homeHref = "/",
  onSearchSubmit,
  searchSuggestions = [],
}: HeaderProps) {
  const { itemCount, totals } = useCart();
  const { scrollY } = useScroll();
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [managedNavLinks, setManagedNavLinks] = useState<{ href: string; label: string }[]>([]);
  const headerRef = useRef<HTMLElement>(null);

  useMotionValueEvent(scrollY, "change", (latest) => setIsScrolled(latest > 20));

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1024 && isMobileMenuOpen) {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, [isMobileMenuOpen]);

  useEffect(() => {
    let active = true;
    fetch(`${publicConfig.apiBaseUrl}/public/platform/content?kind=HEADER_LINK`)
      .then((response) => (response.ok ? response.json() : []))
      .then((items: ManagedHeaderItem[]) => {
        if (!active || !Array.isArray(items)) return;
        const links = items
          .filter((item) => item.label && item.destination && (item.destination.startsWith("/") || item.destination.startsWith("#")))
          .sort((left, right) => left.displayOrder - right.displayOrder)
          .map((item) => ({ href: item.destination as string, label: item.label as string }));
        if (links.length) setManagedNavLinks(links);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const rawNavLinks = managedNavLinks.length
    ? managedNavLinks
    : [
        { href: "/discover", label: "Discover" },
        { href: homeHref === "/" ? "#offers" : `${homeHref}#offers`, label: "Offers" },
      ];
  // Content links are admin-editable, so guard against duplicate destinations
  // before rendering both desktop and mobile navigation lists.
  const navLinks = Array.from(
    new Map(rawNavLinks.map((link) => [link.href, link])).values(),
  );

  return (
    <motion.header
      ref={headerRef}
      className={`header--premium${isScrolled ? " scrolled" : ""}`}
      animate={{ y: isScrolled ? 0 : 0 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
    >
      <div className="header__inner">
        <Link className="header__brand" href={homeHref} aria-label="Mealora home">
          <Image className="mealora-logo mealora-logo--header" src="/mealora-logo.png" alt="Mealora" width={142} height={42} />
        </Link>

        <nav className="header__nav" aria-label="Main navigation">
          {navLinks.map((link) => (
            <Link key={link.href} className="header__nav-link" href={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="header__search">
          <SearchBar
            compact
            id="header-search"
            onChange={onQueryChange}
            onSubmit={onSearchSubmit}
            suggestions={searchSuggestions}
            value={query}
          />
        </div>

        <div className="header__actions">
          <LocationSelector compact onChange={onLocationChange} value={location} />

          <Link
            aria-label={
              itemCount
                ? `Cart, ${itemCount} ${itemCount === 1 ? "item" : "items"}, ${formatCartMoney(totals.finalTotalMinor)}`
                : "Cart, currently empty"
            }
            className="header__cart"
            href="/cart"
          >
            <BagIcon />
            <span className="header__cart-copy">
              <span className="header__cart-label">Cart</span>
              {itemCount ? <small>{formatCartMoney(totals.finalTotalMinor)}</small> : null}
            </span>
            <span className="header__cart-count">{itemCount}</span>
          </Link>

          <AuthEntryDialog compact />
        </div>

        <button
          type="button"
          className="header__mobile-menu-btn"
          aria-label={isMobileMenuOpen ? "Close menu" : "Open menu"}
          aria-expanded={isMobileMenuOpen}
          onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        >
          {isMobileMenuOpen ? (
            <XIcon width="24" height="24" />
          ) : (
            <MenuIcon width="24" height="24" />
          )}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {isMobileMenuOpen && (
          <motion.div
            className="header__mobile-menu"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
          >
            <div className="header__mobile-inner">
              <nav className="header__mobile-nav" aria-label="Mobile navigation">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    className="header__mobile-nav-link"
                    href={link.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
              <div className="header__mobile-actions">
                <DietaryToggle compact onChange={onDietaryChange} value={dietary} />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.header>
  );
}

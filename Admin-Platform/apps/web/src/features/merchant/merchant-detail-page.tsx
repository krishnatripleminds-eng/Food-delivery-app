"use client";

import { gsap } from "gsap";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { ClockIcon, LocationIcon, SearchIcon, StarIcon } from "@/components/ui/icons";
import { RemoteImage } from "@/components/ui/remote-image";
import { MerchantConflictDialog } from "@/features/cart/components/merchant-conflict-dialog";
import { DietaryToggle } from "@/features/discovery/components/dietary-toggle";
import { Footer } from "@/features/discovery/components/footer";
import { Header } from "@/features/discovery/components/header";
import { CustomizationDialog } from "@/features/merchant/components/customization-dialog";
import { MenuItemCard } from "@/features/merchant/components/menu-item-card";
import {
  menuSections,
  merchantMenuStateToSearchParams,
} from "@/features/merchant/merchant-menu-state";
import { createCartItem } from "@/services/cart-service";
import { marketplaceDiscoveryService } from "@/services/marketplace-discovery-service";
import { useCart } from "@/state/cart-state";
import type { CartItem } from "@/types/cart";
import type {
  CustomizationSelections,
  MenuItem,
  MerchantMenuQueryState,
  MerchantPageData,
} from "@/types/merchant-detail";

interface MerchantDetailPageProps {
  merchantId: string;
  initialQuery: MerchantMenuQueryState;
}

type PageStatus = "LOADING" | "LOADED" | "NOT_FOUND" | "ERROR";

function formatMoney(amountMinor: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amountMinor / 100);
}

const menuSkeletonKeys = ["one", "two", "three", "four", "five", "six"];

export function MerchantDetailPage({ merchantId, initialQuery }: MerchantDetailPageProps) {
  const router = useRouter();
  const { cart, addItem: addCartItem, replaceWithItem, updateQuantity } = useCart();
  const [status, setStatus] = useState<PageStatus>("LOADING");
  const [data, setData] = useState<MerchantPageData | null>(null);
  const [queryState, setQueryState] = useState(initialQuery);
  const [location, setLocation] = useState("Indiranagar, Bengaluru");
  const [globalSearch, setGlobalSearch] = useState("");
  const [activeSection, setActiveSection] = useState(initialQuery.category || "all");
  const [customizingItem, setCustomizingItem] = useState<MenuItem | null>(null);
  const [pendingConflictItem, setPendingConflictItem] = useState<CartItem | null>(null);
  const [toast, setToast] = useState("");

  const closeCustomization = useCallback(() => setCustomizingItem(null), []);

  useEffect(() => {
    let active = true;
    setStatus("LOADING");
    const options = { simulateError: queryState.simulateError };
    Promise.all([
      marketplaceDiscoveryService.getMerchantDetails(merchantId, options),
      marketplaceDiscoveryService.getMerchantMenu(merchantId, options),
      marketplaceDiscoveryService.getMerchantOffers(merchantId, options),
      marketplaceDiscoveryService.getMerchantReviewSummary(merchantId, options),
    ])
      .then(([details, menu, offers, reviewSummary]) => {
        if (!active) return;
        if (!details || !menu || !reviewSummary) {
          setStatus("NOT_FOUND");
          return;
        }
        setData({ details, menu, offers, reviewSummary });
        setStatus("LOADED");
      })
      .catch(() => {
        if (active) setStatus("ERROR");
      });
    return () => {
      active = false;
    };
  }, [merchantId, queryState.simulateError]);

  const sections = useMemo(
    () => (data ? menuSections(data.menu.categories, data.menu.items, queryState) : []),
    [data, queryState],
  );

  useEffect(() => {
    setActiveSection(queryState.category || "all");
  }, [queryState.category]);

  useEffect(() => {
    if (status !== "LOADED") return;
    const context = gsap.context(() => {
      const intro = gsap.timeline({ defaults: { ease: "power3.out" } });
      intro
        .from(".merchant-market-hero__image", { autoAlpha: 0, scale: 1.06, duration: 0.8 })
        .from(
          ".merchant-market-hero__content > *",
          { autoAlpha: 0, y: 22, duration: 0.52, stagger: 0.07 },
          "-=0.48",
        )
        .from(
          ".merchant-service-row > *, .merchant-offers, .merchant-menu__heading",
          { autoAlpha: 0, y: 16, duration: 0.45, stagger: 0.06 },
          "-=0.2",
        );
    }, ".merchant-page");
    return () => context.revert();
  }, [status]);

  useEffect(() => {
    const timeout = globalThis.setTimeout(() => {
      const params = merchantMenuStateToSearchParams(queryState).toString();
      globalThis.history.replaceState(
        globalThis.history.state,
        "",
        params ? `/restaurants/${merchantId}?${params}` : `/restaurants/${merchantId}`,
      );
    }, 120);
    return () => globalThis.clearTimeout(timeout);
  }, [merchantId, queryState]);

  useEffect(() => {
    if (status !== "LOADED" || queryState.category || !sections.length) return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>("[data-menu-section]"));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting);
        if (visible instanceof IntersectionObserverEntry) {
          setActiveSection((visible.target as HTMLElement).dataset.menuSection ?? "all");
        }
      },
      { rootMargin: "-150px 0px -65% 0px", threshold: 0.05 },
    );
    for (const node of nodes) observer.observe(node);
    return () => observer.disconnect();
  }, [queryState.category, sections, status]);

  function updateQuery(next: MerchantMenuQueryState) {
    setQueryState(next);
  }

  function selectCategory(category: string) {
    setActiveSection(category || "all");
    updateQuery({ ...queryState, category });
    globalThis.setTimeout(() => {
      if (!category) document.querySelector("#menu-start")?.scrollIntoView({ behavior: "smooth" });
      else
        document
          .querySelector(`[data-menu-section="${category}"]`)
          ?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 0);
  }

  function addItem(item: MenuItem) {
    setCustomizingItem(item);
  }

  function changeItemQuantity(itemId: string, change: -1 | 1) {
    const line = cart.items.find((item) => item.menuItemId === itemId);
    if (!line) return;
    updateQuantity(line.id, Math.max(1, line.quantity + change));
  }

  function addPreparedItem(item: CartItem) {
    if (cart.merchantId && cart.merchantId !== item.merchantId) {
      setPendingConflictItem(item);
      return;
    }
    addCartItem(item);
    setToast(`${item.quantity} × ${item.name} added to your cart.`);
  }

  function confirmCustomization(
    item: MenuItem,
    quantity: number,
    selections: CustomizationSelections,
  ) {
    if (!data) return;
    addPreparedItem(createCartItem(item, data.details.merchant, quantity, selections));
    closeCustomization();
  }

  function menuItemQuantity(menuItemId: string) {
    if (cart.merchantId !== merchantId) return 0;
    return cart.items
      .filter((item) => item.menuItemId === menuItemId)
      .reduce((total, item) => total + item.quantity, 0);
  }

  const header = (
    <Header
      dietary={queryState.dietary}
      homeHref="/"
      location={location}
      onDietaryChange={(dietary) => updateQuery({ ...queryState, dietary })}
      onLocationChange={setLocation}
      onQueryChange={setGlobalSearch}
      onSearchSubmit={() => {
        const params = new URLSearchParams();
        if (globalSearch.trim()) params.set("query", globalSearch.trim());
        router.push(params.size ? `/discover?${params}` : "/discover");
      }}
      query={globalSearch}
    />
  );

  if (status === "LOADING") {
    return (
      <div className="merchant-page" id="top">
        {header}
        <main aria-busy="true" aria-label="Loading restaurant details">
          <div className="merchant-loading-hero skeleton" />
          <div className="merchant-loading-menu">
            {menuSkeletonKeys.map((key) => (
              <span className="skeleton skeleton--merchant-menu" key={key} />
            ))}
          </div>
        </main>
      </div>
    );
  }

  if (status === "NOT_FOUND") {
    return (
      <div className="merchant-page" id="top">
        {header}
        <main className="merchant-page-state">
          <EmptyState
            actionLabel="Back to restaurants"
            description="The requested restaurant is not approved and published, or no longer available."
            onAction={() => router.push("/discover")}
            title="Restaurant or hotel not found"
          />
        </main>
      </div>
    );
  }

  if (status === "ERROR" || !data) {
    return (
      <div className="merchant-page" id="top">
        {header}
        <main className="merchant-page-state">
          <EmptyState
            actionLabel="Try again"
            description="The public restaurant service could not load this page."
            onAction={() => updateQuery({ ...queryState, simulateError: undefined })}
            title="We couldn't load this restaurant right now"
          />
        </main>
      </div>
    );
  }

  const { merchant } = data.details;
  const orderingDisabled = !merchant.isOpen;
  const navCategories = [
    { id: "", name: "All" },
    ...(data.menu.items.some((item) => item.isPopular) ? [{ id: "popular", name: "Popular" }] : []),
    ...data.menu.categories,
  ];

  return (
    <div className="merchant-page" id="top">
      {header}
      <main>
        <section className="merchant-market-hero" aria-labelledby="merchant-name">
          <div className="merchant-market-hero__image">
            <RemoteImage
              alt={merchant.imageAlt}
              fetchPriority="high"
              fill
              loading="eager"
              priority
              sizes="(max-width: 760px) 100vw, 48vw"
              src={merchant.image}
            />
          </div>
          <div className="merchant-market-hero__content">
            <Link className="merchant-breadcrumb" href="/discover">
              ← Back to restaurants
            </Link>
            <p className="merchant-business-type">
              {merchant.businessType === "HOTEL" ? "Hotel kitchen" : "Restaurant"}
            </p>
            <h1 id="merchant-name">{merchant.name}</h1>
            <p className="merchant-cuisines">{merchant.cuisine.join(" • ")}</p>
            <div className="merchant-hero-facts">
              <span>
                <StarIcon /> <strong>{data.reviewSummary.rating.toFixed(1)}</strong> (
                {data.reviewSummary.ratingCount.toLocaleString("en-IN")} ratings)
              </span>
              <span>
                <ClockIcon /> {merchant.etaMinutes.min}–{merchant.etaMinutes.max} min
              </span>
              <span>
                {merchant.deliveryFeeMinor
                  ? `${formatMoney(merchant.deliveryFeeMinor)} delivery`
                  : "Free delivery"}
              </span>
              {merchant.minimumOrderMinor ? (
                <span>{formatMoney(merchant.minimumOrderMinor)} minimum</span>
              ) : null}
            </div>
            <div
              className={`merchant-open-state merchant-open-state--${merchant.isOpen ? "open" : "closed"}`}
            >
              <span aria-hidden="true" />
              <strong>{merchant.isOpen ? "Open now" : "Currently closed"}</strong>
              {!merchant.isOpen && data.details.nextOpeningTime ? (
                <small>{data.details.nextOpeningTime}</small>
              ) : null}
            </div>
          </div>
        </section>

        <section className="merchant-service-row" aria-label="Merchant information summary">
          <div>
            <LocationIcon />
            <span>
              <small>Delivery to</small>
              <strong>{location}</strong>
            </span>
          </div>
          <div>
            <StarIcon />
            <span>
              <small>Customer rating</small>
              <strong>
                {merchant.rating.toFixed(1)} from {merchant.ratingCount.toLocaleString("en-IN")}
              </strong>
            </span>
          </div>
          <div>
            <ClockIcon />
            <span>
              <small>Delivery time</small>
              <strong>
                {merchant.etaMinutes.min}–{merchant.etaMinutes.max} min
              </strong>
            </span>
          </div>
          <div>
            <span className="merchant-service-row__currency" aria-hidden="true">
              ₹
            </span>
            <span>
              <small>Minimum order</small>
              <strong>
                {merchant.minimumOrderMinor
                  ? formatMoney(merchant.minimumOrderMinor)
                  : "No minimum"}
              </strong>
            </span>
          </div>
          <details>
            <summary>Restaurant information</summary>
            <div className="merchant-info-panel">
              <h2>About {merchant.name}</h2>
              <p>{data.details.about}</p>
              <dl>
                <div>
                  <dt>Address</dt>
                  <dd>{data.details.address}</dd>
                </div>
                <div>
                  <dt>Hours</dt>
                  <dd>{data.details.operatingHours}</dd>
                </div>
                <div>
                  <dt>Delivery</dt>
                  <dd>{data.details.deliveryCoverage}</dd>
                </div>
                <div>
                  <dt>Dietary</dt>
                  <dd>
                    {merchant.dietaryAvailability
                      .map((type) => (type === "VEG" ? "Vegetarian" : "Non-vegetarian"))
                      .join(" and ")}
                  </dd>
                </div>
              </dl>
            </div>
          </details>
        </section>

        {data.offers.length ? (
          <section className="merchant-offers" aria-labelledby="merchant-offers-title">
            <div>
              <span>Offers</span>
              <h2 id="merchant-offers-title">Savings from this kitchen</h2>
            </div>
            <div className="merchant-offers__rail">
              {data.offers.map((offer) => (
                <article key={offer.id}>
                  <strong>{offer.title}</strong>
                  <p>{offer.description}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        <section className="merchant-menu" id="menu-start" aria-labelledby="menu-heading">
          <div className="merchant-menu__heading">
            <div>
              <p>Browse the menu</p>
              <h2 id="menu-heading">Choose something delicious</h2>
            </div>
            <label className="menu-search">
              <span className="sr-only">Search in this menu</span>
              <SearchIcon />
              <input
                onChange={(event) => updateQuery({ ...queryState, search: event.target.value })}
                placeholder="Search in this menu"
                type="search"
                value={queryState.search}
              />
            </label>
          </div>
          <div className="merchant-menu__dietary">
            <span>Filter menu</span>
            <DietaryToggle
              onChange={(dietary) => updateQuery({ ...queryState, dietary })}
              value={queryState.dietary}
            />
          </div>
          <nav className="menu-category-nav" aria-label="Menu categories">
            {navCategories.map((category) => (
              <button
                aria-current={activeSection === (category.id || "all") ? "true" : undefined}
                key={category.id || "all"}
                onClick={() => selectCategory(category.id)}
                type="button"
              >
                {category.name}
              </button>
            ))}
          </nav>

          {sections.length ? (
            <div className="menu-sections">
              {sections.map((section) => (
                <section data-menu-section={section.id} id={`menu-${section.id}`} key={section.id}>
                  <div className="menu-section-heading">
                    <h2>{section.name}</h2>
                    <span>{section.items.length} items</span>
                  </div>
                  <div className="menu-item-grid">
                    {section.items.map((item) => (
                      <MenuItemCard
                        item={item}
                        key={`${section.id}-${item.id}`}
                        onAdd={addItem}
                        onQuantityChange={changeItemQuantity}
                        orderingDisabled={orderingDisabled}
                        quantity={menuItemQuantity(item.id)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <EmptyState
              actionLabel="Clear menu filters"
              description="Try another item, category, or dietary option."
              onAction={() => updateQuery({ category: "", dietary: "ALL", search: "" })}
              title="No menu items match this view"
            />
          )}
        </section>
      </main>
      <div className="menu-toast" aria-live="polite">
        {toast}
      </div>
      <CustomizationDialog
        item={customizingItem}
        onClose={closeCustomization}
        onConfirm={confirmCustomization}
      />
      <MerchantConflictDialog
        currentMerchantName={cart.merchantName ?? "another restaurant"}
        onCancel={() => setPendingConflictItem(null)}
        onReplace={(item) => {
          replaceWithItem(item);
          setPendingConflictItem(null);
          setToast(`${item.name} added to a new cart.`);
        }}
        pendingItem={pendingConflictItem}
      />
      <Footer />
    </div>
  );
}

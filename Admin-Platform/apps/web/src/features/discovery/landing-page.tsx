"use client";

import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionHeader } from "@/components/ui/section-header";
import { ArrowRightIcon, SparklesIcon } from "@/components/ui/icons";
import { publicConfig } from "@/config/public-config";
import { CategoryCard } from "@/features/discovery/components/category-card";
import {
  DiscoveryControls,
  type DiscoverySort,
} from "@/features/discovery/components/discovery-controls";
import { FoodCard } from "@/features/discovery/components/food-card";
import { Footer } from "@/features/discovery/components/footer";
import { Header } from "@/features/discovery/components/header";
import { MarketplaceRail } from "@/features/discovery/components/marketplace-rail";
import { MerchantCard } from "@/features/discovery/components/merchant-card";
import { OfferCard } from "@/features/discovery/components/offer-card";
import { matchesDietaryFilter, merchantDetailHref } from "@/services/discovery-service";
import { marketplaceDiscoveryService } from "@/services/marketplace-discovery-service";
import type { DietaryFilter, FoodItem, LandingDiscoveryData, Merchant } from "@/types/discovery";

const merchantSkeletonKeys = Array.from({ length: 8 }, (_, index) => `merchant-${index}`);
const categorySkeletonKeys = Array.from({ length: 8 }, (_, index) => `category-${index}`);
const heroVideoSources = ["/hero-food.mp4", "/hero-food-2.mp4", "/hero-food-3.mp4"];
type LandingCopyItem = { sectionKey: string | null; title: string | null; body: string | null; label: string | null; destination: string | null };

export function LandingPage() {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const [data, setData] = useState<LandingDiscoveryData | null>(null);
  const [landingCopy, setLandingCopy] = useState<Record<string, LandingCopyItem>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("Indiranagar, Bengaluru");
  const [manualLocation, setManualLocation] = useState("Indiranagar, Bengaluru");
  const [dietary, setDietary] = useState<DietaryFilter>("ALL");
  const [sort, setSort] = useState<DiscoverySort>("RECOMMENDED");
  const [freeDeliveryOnly, setFreeDeliveryOnly] = useState(false);
  const [openOnly, setOpenOnly] = useState(false);
  const [heroVideoIndex, setHeroVideoIndex] = useState(0);
  const discoveryRef = useRef<HTMLElement>(null);
  const sectionRefs = useRef<(HTMLElement | null)[]>([]);
  const searchSuggestions = useMemo(() => {
    if (!data) return [];
    return [...data.merchants.map((merchant) => merchant.name), ...data.popularFood.map((item) => item.name), ...data.merchants.flatMap((merchant) => merchant.cuisine)];
  }, [data]);

  useEffect(() => {
    let active = true;
    marketplaceDiscoveryService
      .getLandingData()
      .then((landingData) => {
        if (active) {
          setData(landingData);
          setLoadError(null);
        }
      })
      .catch(() => {
        if (active) setLoadError("We could not load nearby places right now.");
      });
    return () => {
      active = false;
    };
  }, []);

  const heroTitle = landingCopy["hero-title"]?.title ?? "Good food,\nright here,\nright now.";
  const heroLead = landingCopy["hero-lead"]?.body ?? "Find neighbourhood favourites, hotel kitchens and dishes worth leaving home for.";
  const heroOfferTitle = landingCopy["hero-offer"]?.title ?? "Free delivery on your first order";
  const heroOfferBody = landingCopy["hero-offer"]?.body ?? "Extra offers are waiting in selected kitchens today.";
  const primaryCta = landingCopy["hero-primary-cta"]?.label ?? "Explore nearby";
  const secondaryCta = landingCopy["hero-secondary-cta"]?.label ?? "Browse all restaurants";

  useEffect(() => {
    let active = true;
    fetch(`${publicConfig.apiBaseUrl}/public/platform/content?kind=LANDING_COPY`)
      .then((response) => (response.ok ? response.json() : []))
      .then((items: LandingCopyItem[]) => {
        if (!active || !Array.isArray(items)) return;
        setLandingCopy(Object.fromEntries(items.filter((item) => item.sectionKey).map((item) => [item.sectionKey, item])));
      })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const merchants = useMemo(() => {
    if (!data) return [];
    const normalizedQuery = query.trim().toLocaleLowerCase();
    const filtered = data.merchants.filter((merchant) => {
      const dishes = data.popularFood
        .filter((item) => item.merchantId === merchant.id)
        .map((item) => item.name);
      const searchable = [
        merchant.name,
        merchant.businessType,
        merchant.area,
        ...merchant.cuisine,
        ...dishes,
      ]
        .join(" ")
        .toLocaleLowerCase();
      return (
        searchable.includes(normalizedQuery) &&
        matchesDietaryFilter(merchant.dietaryAvailability, dietary) &&
        (!freeDeliveryOnly || merchant.deliveryFeeMinor === 0) &&
        (!openOnly || merchant.isOpen)
      );
    });

    return filtered.toSorted((left, right) => {
      if (sort === "FASTEST") return left.etaMinutes.max - right.etaMinutes.max;
      if (sort === "RATING") return right.rating - left.rating;
      return Number(right.featured) - Number(left.featured) || right.rating - left.rating;
    });
  }, [data, dietary, freeDeliveryOnly, openOnly, query, sort]);

  const popularFood = useMemo(() => {
    if (!data) return [];
    const normalizedQuery = query.trim().toLocaleLowerCase();
    return data.popularFood.filter((item) => {
      const searchable = `${item.name} ${item.merchantName}`.toLocaleLowerCase();
      return (
        (dietary === "ALL" || item.foodType === dietary) &&
        (!normalizedQuery || searchable.includes(normalizedQuery))
      );
    });
  }, [data, dietary, query]);

  function discover() {
    const trimmed = manualLocation.trim();
    if (trimmed) setLocation(trimmed);
    discoveryRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  function resetDiscovery() {
    setQuery("");
    setDietary("ALL");
    setSort("RECOMMENDED");
    setFreeDeliveryOnly(false);
    setOpenOnly(false);
  }

  function selectCategory(category: string) {
    setQuery(category);
    discoveryRef.current?.scrollIntoView({
      behavior: prefersReducedMotion ? "auto" : "smooth",
      block: "start",
    });
  }

  function collectionItems(itemIds: string[]) {
    if (!data) return { merchants: [] as Merchant[], food: [] as FoodItem[] };
    return {
      merchants: data.merchants.filter(
        (merchant) =>
          itemIds.includes(merchant.id) &&
          matchesDietaryFilter(merchant.dietaryAvailability, dietary),
      ),
      food: data.popularFood.filter(
        (item) => itemIds.includes(item.id) && (dietary === "ALL" || item.foodType === dietary),
      ),
    };
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 20, scale: 0.95 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
    },
  };

  return (
    <div id="top" className="landing-page">
      <main>
        {/* Hero Section - Redesigned */}
        <section className="hero hero--redesigned" aria-labelledby="hero-title">
          <video
            autoPlay
            className="hero__video"
            tabIndex={-1}
            muted
            onEnded={() => setHeroVideoIndex((index) => (index + 1) % heroVideoSources.length)}
            playsInline
            poster="/auth-food-landscape-v2.png"
            preload="metadata"
            key={heroVideoSources[heroVideoIndex]}
          >
            <source src={heroVideoSources[heroVideoIndex]} type="video/mp4" />
          </video>
          <div aria-hidden="true" className="hero__video-overlay" />

          <Header
            dietary={dietary}
            location={location}
            onDietaryChange={setDietary}
            onLocationChange={(value) => {
              setLocation(value);
              if (value !== "Location unavailable") setManualLocation(value);
            }}
            onQueryChange={setQuery}
            onSearchSubmit={(submittedValue) => {
              const nextQuery = (submittedValue ?? query).trim();
              if (nextQuery) router.push(`/discover?query=${encodeURIComponent(nextQuery)}`);
            }}
            searchSuggestions={searchSuggestions}
            query={query}
            homeHref="/"
          />

          <motion.aside
            aria-label="Limited time offer"
            className="hero-offer-banner"
            initial={prefersReducedMotion ? false : { opacity: 0, y: -14 }}
            animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={prefersReducedMotion ? undefined : { delay: 0.2, duration: 0.55 }}
          >
            <SparklesIcon className="hero-offer-banner__sparkle" />
            <span aria-hidden="true" className="hero-offer-banner__orb hero-offer-banner__orb--one" />
            <span aria-hidden="true" className="hero-offer-banner__orb hero-offer-banner__orb--two" />
            <div>
              <strong>{heroOfferTitle}</strong>
              <span>{heroOfferBody}</span>
            </div>
            <a href="#offers">See offers <ArrowRightIcon aria-hidden="true" /></a>
          </motion.aside>

          <motion.div
            className="hero__content hero__content--centered"
            initial={prefersReducedMotion ? false : { opacity: 0, y: 24 }}
            animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
            transition={
              prefersReducedMotion ? undefined : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
            }
          >
            <motion.p
              className="hero__eyebrow"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={prefersReducedMotion ? undefined : { delay: 0.12, duration: 0.55 }}
            >
              <span>00 / DISCOVER</span>
              <span>FOOD MARKETPLACE</span>
            </motion.p>

            <motion.h1
              id="hero-title"
              className="hero__title"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 34 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={
                prefersReducedMotion
                  ? undefined
                  : { delay: 0.28, duration: 0.85, ease: [0.16, 1, 0.3, 1] }
              }
            >
              {heroTitle.split("\n").map((line, index) => <span className={`hero__title-line hero__title-line--${Math.min(index + 1, 3)}`} key={`${line}-${index}`}>{line}</span>)}
            </motion.h1>

            <motion.p
              className="hero__lead hero__lead--redesigned"
              initial={prefersReducedMotion ? false : { opacity: 0 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1 }}
              transition={prefersReducedMotion ? undefined : { delay: 0.52, duration: 0.6 }}
            >
              {heroLead}
            </motion.p>

            <motion.div
              className="hero__cta-group"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={prefersReducedMotion ? undefined : { delay: 0.64, duration: 0.55 }}
            >
              <button
                className="hero__cta-primary"
                onClick={discover}
                type="button"
                aria-label="Explore restaurants near you"
              >
                {primaryCta}
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </button>
              <a className="hero__cta-secondary" href="/discover">
                {secondaryCta}
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </a>
            </motion.div>

            <motion.div
              className="hero__trust-indicators"
              initial={prefersReducedMotion ? false : { opacity: 0, y: 20 }}
              animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
              transition={prefersReducedMotion ? undefined : { delay: 0.8, duration: 0.6 }}
            >
              <div className="hero__trust-item">
                <span className="hero__trust-value">2,400+</span>
                <span className="hero__trust-label">Restaurants</span>
              </div>
              <div className="hero__trust-item">
                <span className="hero__trust-value">4.7★</span>
                <span className="hero__trust-label">Avg Rating</span>
              </div>
              <div className="hero__trust-item">
                <span className="hero__trust-value">18min</span>
                <span className="hero__trust-label">Avg Delivery</span>
              </div>
              <div className="hero__trust-item">
                <span className="hero__trust-value">120k+</span>
                <span className="hero__trust-label">Happy Customers</span>
              </div>
            </motion.div>
          </motion.div>
        </section>

        {/* Categories Section */}
        <motion.section
          className="section section--animated categories-section"
          ref={(el) => {
            sectionRefs.current[0] = el;
          }}
          aria-labelledby="categories-title"
          initial={false}
          animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ amount: 0.15, once: true }}
          transition={
            prefersReducedMotion ? undefined : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <div className="section__header">
            <SectionHeader
              description="Tap a category to update nearby results"
              title="What are you craving?"
            />
          </div>
          <div className="section__content">
            {data ? (
              <div className="category-rail category-rail--staggered">
                {data.categories.map((category, index) => (
                  <motion.div
                    key={category.id}
                    className="section__item"
                    custom={index}
                    variants={itemVariants}
                    initial={prefersReducedMotion ? false : "hidden"}
                    animate={prefersReducedMotion ? "visible" : undefined}
                    whileInView={prefersReducedMotion ? undefined : "visible"}
                    viewport={{ amount: 0.1, once: true }}
                  >
                    <CategoryCard category={category} onSelect={selectCategory} />
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="category-rail" role="status" aria-label="Loading categories">
                {categorySkeletonKeys.map((key) => (
                  <span className="skeleton skeleton--category" key={key} />
                ))}
              </div>
            )}
          </div>
        </motion.section>

        {/* Offers Section */}
        <motion.section
          id="offers"
          className="section section--animated offers-section"
          ref={(el) => {
            sectionRefs.current[1] = el;
          }}
          aria-labelledby="offers-title"
          initial={false}
          animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ amount: 0.15, once: true }}
          transition={
            prefersReducedMotion ? undefined : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <div className="section__header">
            <SectionHeader
              description="Demonstration promotions only; final eligibility will come from the backend"
              title="Offers for you"
            />
          </div>
          <div className="section__content">
            {data ? (
              <div className="offer-grid">
                {data.offers.map((offer, index) => (
                  <motion.div
                    key={offer.id}
                    className="section__item"
                    custom={index}
                    variants={itemVariants}
                    initial={prefersReducedMotion ? false : "hidden"}
                    animate={prefersReducedMotion ? "visible" : undefined}
                    whileInView={prefersReducedMotion ? undefined : "visible"}
                    viewport={{ amount: 0.1, once: true }}
                  >
                    <OfferCard offer={offer} />
                  </motion.div>
                ))}
              </div>
            ) : null}
          </div>
        </motion.section>

        {/* Restaurants Near You Section */}
        <motion.section
          className="section section--animated merchant-section"
          id="discover"
          ref={discoveryRef}
          aria-labelledby="merchants-title"
          initial={false}
          animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ amount: 0.15, once: true }}
          transition={
            prefersReducedMotion ? undefined : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <div className="section__header">
            <SectionHeader
              actionLabel="Reset filters"
              description={`Popular places delivering to ${location}`}
              onAction={resetDiscovery}
              title="Restaurants near you"
            />
          </div>
          <div className="section__content">
            <div className="results-toolbar">
              <p>
                <strong>{merchants.length}</strong> places match your view
              </p>
              <DiscoveryControls
                dietary={dietary}
                freeDeliveryOnly={freeDeliveryOnly}
                onDietaryChange={setDietary}
                onFreeDeliveryChange={setFreeDeliveryOnly}
                onOpenOnlyChange={setOpenOnly}
                onSortChange={setSort}
                openOnly={openOnly}
                sort={sort}
              />
            </div>
            {loadError ? (
              <EmptyState
                actionLabel="Try again"
                description={loadError}
                onAction={() => window.location.reload()}
                title="Nearby places are taking a little longer"
              />
            ) : data ? (
              merchants.length ? (
                <div className="merchant-grid">
                  {merchants.map((merchant, index) => (
                    <motion.div
                      key={merchant.id}
                      className="section__item merchant-card--enhanced"
                      custom={index}
                      variants={itemVariants}
                      initial={prefersReducedMotion ? false : "hidden"}
                      animate={prefersReducedMotion ? "visible" : undefined}
                      whileInView={prefersReducedMotion ? undefined : "visible"}
                      viewport={{ amount: 0.1, once: true }}
                    >
                      <MerchantCard
                        href={merchantDetailHref(merchant.id)}
                        key={merchant.id}
                        merchant={merchant}
                      />
                    </motion.div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  actionLabel="Clear filters"
                  description="Try another dish, cuisine or dietary option."
                  onAction={resetDiscovery}
                  title="No matching places nearby"
                />
              )
            ) : (
              <div className="merchant-grid" role="status" aria-label="Loading nearby merchants">
                {merchantSkeletonKeys.map((key) => (
                  <span className="skeleton skeleton--merchant" key={key} />
                ))}
              </div>
            )}
          </div>
        </motion.section>

        {/* Collections - Merchants */}
        {data?.collections
          .filter((collection) => collection.kind === "MERCHANT")
          .map((collection, _sectionIndex) => {
            const items = collectionItems(collection.itemIds);
            return items.merchants.length ? (
              <motion.section
                key={collection.id}
                className="section section--animated"
                ref={(el) => {
                  sectionRefs.current[sectionRefs.current.length] = el;
                }}
                aria-labelledby={`collection-${collection.id}`}
                initial={false}
                animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ amount: 0.15, once: true }}
                transition={
                  prefersReducedMotion ? undefined : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
                }
              >
                <div className="section__content">
                  <MarketplaceRail
                    description={collection.description}
                    key={collection.id}
                    merchants={items.merchants}
                    title={collection.title}
                  />
                </div>
              </motion.section>
            ) : null;
          })}

        {/* Popular Food Section */}
        <motion.section
          className="section section--animated popular-section"
          ref={(el) => {
            sectionRefs.current[sectionRefs.current.length] = el;
          }}
          aria-labelledby="popular-title"
          initial={false}
          animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ amount: 0.15, once: true }}
          transition={
            prefersReducedMotion ? undefined : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <div className="section__header">
            <SectionHeader
              actionLabel="Browse all"
              actionHref="/discover"
              description="Food people are ordering from nearby restaurants and hotels"
              title="What are people ordering?"
            />
          </div>
          <div className="section__content">
            {popularFood.length ? (
              <div className="food-rail">
                {popularFood.map((item, index) => (
                  <motion.div
                    key={item.id}
                    className="section__item food-card--enhanced"
                    custom={index}
                    variants={itemVariants}
                    initial={prefersReducedMotion ? false : "hidden"}
                    animate={prefersReducedMotion ? "visible" : undefined}
                    whileInView={prefersReducedMotion ? undefined : "visible"}
                    viewport={{ amount: 0.1, once: true }}
                  >
                    <FoodCard
                      item={item}
                      merchant={data?.merchants.find((merchant) => merchant.id === item.merchantId)}
                    />
                  </motion.div>
                ))}
              </div>
            ) : (
              <EmptyState
                actionLabel="Clear search"
                description="Try a broader restaurant, dish or cuisine search."
                onAction={() => setQuery("")}
                title="No dishes match this search"
              />
            )}
          </div>
        </motion.section>

        {/* Collections - Food */}
        {data?.collections
          .filter((collection) => collection.kind === "FOOD")
          .map((collection, _sectionIndex) => {
            const items = collectionItems(collection.itemIds);
            return items.food.length ? (
              <motion.section
                key={collection.id}
                className="section section--animated"
                ref={(el) => {
                  sectionRefs.current[sectionRefs.current.length] = el;
                }}
                aria-labelledby={`collection-${collection.id}`}
                initial={false}
                animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
                viewport={{ amount: 0.15, once: true }}
                transition={
                  prefersReducedMotion ? undefined : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
                }
              >
                <div className="section__content">
                  <MarketplaceRail
                    description={collection.description}
                    food={items.food}
                    key={collection.id}
                    title={collection.title}
                  />
                </div>
              </motion.section>
            ) : null;
          })}

        {/* Service Strip Section */}
        <motion.section
          className="section section--animated service-strip"
          ref={(el) => {
            sectionRefs.current[sectionRefs.current.length] = el;
          }}
          aria-label="How ordering works"
          initial={false}
          animate={prefersReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ amount: 0.15, once: true }}
          transition={
            prefersReducedMotion ? undefined : { duration: 0.8, ease: [0.22, 1, 0.36, 1] }
          }
        >
          <div className="section__header">
            <SectionHeader
              title="How it works"
              description="From craving to doorstep in three simple steps"
            />
          </div>
          <div className="section__content">
            <div className="service-grid">
              <motion.article
                className="section__item service-card"
                variants={itemVariants}
                custom={0}
                initial={prefersReducedMotion ? false : "hidden"}
                animate={prefersReducedMotion ? "visible" : undefined}
                whileInView={prefersReducedMotion ? undefined : "visible"}
                viewport={{ amount: 0.1, once: true }}
              >
                <span className="service-card__number">01</span>
                <div className="service-card__content">
                  <strong>Find your food</strong>
                  <span>Explore nearby restaurants and dishes.</span>
                </div>
              </motion.article>
              <motion.article
                className="section__item service-card"
                variants={itemVariants}
                custom={1}
                initial={prefersReducedMotion ? false : "hidden"}
                animate={prefersReducedMotion ? "visible" : undefined}
                whileInView={prefersReducedMotion ? undefined : "visible"}
                viewport={{ amount: 0.1, once: true }}
              >
                <span className="service-card__number">02</span>
                <div className="service-card__content">
                  <strong>Build your order</strong>
                  <span>Choose favourites and customise your meal.</span>
                </div>
              </motion.article>
              <motion.article
                className="section__item service-card"
                variants={itemVariants}
                custom={2}
                initial={prefersReducedMotion ? false : "hidden"}
                animate={prefersReducedMotion ? "visible" : undefined}
                whileInView={prefersReducedMotion ? undefined : "visible"}
                viewport={{ amount: 0.1, once: true }}
              >
                <span className="service-card__number">03</span>
                <div className="service-card__content">
                  <strong>Get it delivered</strong>
                  <span>Follow your order and enjoy your food.</span>
                </div>
              </motion.article>
            </div>
          </div>
        </motion.section>
      </main>
      <Footer />
    </div>
  );
}

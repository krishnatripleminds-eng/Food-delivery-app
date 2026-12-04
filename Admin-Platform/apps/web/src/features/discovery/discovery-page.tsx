"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import { LocationIcon } from "@/components/ui/icons";
import { SectionHeader } from "@/components/ui/section-header";
import {
  DiscoveryFilterPanel,
  DiscoverySortControl,
} from "@/features/discovery/components/discovery-filter-panel";
import { Footer } from "@/features/discovery/components/footer";
import { Header } from "@/features/discovery/components/header";
import { MerchantCard } from "@/features/discovery/components/merchant-card";
import {
  discoveryStateToSearchParams,
  resetDiscoveryFilters,
} from "@/features/discovery/discovery-query";
import { merchantDetailHref } from "@/services/discovery-service";
import type { DiscoveryPageData, DiscoveryQueryState, Merchant } from "@/types/discovery";
import { useDiscoveryMerchants, useDiscoveryPageData } from "./hooks/use-discovery-queries";

const skeletonKeys = Array.from({ length: 8 }, (_, index) => `discovery-skeleton-${index}`);
const categorySkeletonKeys = ["one", "two", "three", "four", "five", "six", "seven"];

interface DiscoveryPageProps {
  initialState: DiscoveryQueryState;
}

export function DiscoveryPage({ initialState }: DiscoveryPageProps) {
  const router = useRouter();
  const [state, setState] = useState(initialState);
  const [addressDraft, setAddressDraft] = useState(initialState.location);
  const pageDataQuery = useDiscoveryPageData();
  const merchantsQuery = useDiscoveryMerchants(state);
  const data: DiscoveryPageData | null = pageDataQuery.data ?? null;
  const merchants: Merchant[] = merchantsQuery.data ?? [];
  const loading = merchantsQuery.isLoading;
  const error = Boolean(pageDataQuery.error || merchantsQuery.error);

  function updateState(next: DiscoveryQueryState) {
    setState(next);
    const params = discoveryStateToSearchParams(next).toString();
    router.replace(params ? `/discover?${params}` : "/discover", { scroll: false });
  }

  function resetFilters() {
    updateState(resetDiscoveryFilters(state));
  }

  function applyAddress() {
    const location = addressDraft.trim();
    if (location) updateState({ ...state, location });
  }

  const activeCategoryName = data?.categories.find(
    (category) => category.id === state.category || category.query === state.category,
  )?.name;
  const curatedCollections = useMemo(() => {
    if (!data) return [];
    return data.collections
      .filter((collection) => collection.kind === "MERCHANT")
      .map((collection) => ({
        ...collection,
        merchants: data.merchants.filter((merchant) => collection.itemIds.includes(merchant.id)),
      }))
      .filter((collection) => collection.merchants.length);
  }, [data]);
  const searchSuggestions = useMemo(() => {
    if (!data) return [];
    return [
      ...data.merchants.map((merchant) => merchant.name),
      ...data.availableCuisines,
      ...data.merchants.flatMap((merchant) => merchant.cuisine),
    ];
  }, [data]);

  function submitSearch(submittedValue?: string) {
    const query = (submittedValue ?? state.query).trim();
    if (!query) return;
    updateState({ ...state, query });
  }

  return (
    <div id="top" className="discovery-page">
      <Header
        dietary={state.dietary}
        homeHref="/"
        location={state.location}
        onDietaryChange={(dietary) => updateState({ ...state, dietary })}
        onLocationChange={(location) => {
          setAddressDraft(location);
          updateState({ ...state, location });
        }}
        onQueryChange={(query) => updateState({ ...state, query })}
        onSearchSubmit={submitSearch}
        searchSuggestions={searchSuggestions}
        query={state.query}
      />

      <main>
        <section className="discovery-intro" aria-labelledby="discovery-title">
          <div>
            <p className="discovery-eyebrow">Customer marketplace</p>
            <h1 id="discovery-title">
              {activeCategoryName
                ? `${activeCategoryName} near ${state.location.split(",")[0]}`
                : `Restaurants near ${state.location.split(",")[0]}`}
            </h1>
            <p>Browse restaurants and hotel kitchens delivering to your selected location.</p>
          </div>
          <form
            className="discovery-location-card"
            onSubmit={(event) => {
              event.preventDefault();
              applyAddress();
            }}
          >
            <LocationIcon />
            <label htmlFor="discovery-address">
              <span>Delivery to your selected location</span>
              <input
                id="discovery-address"
                onChange={(event) => setAddressDraft(event.target.value)}
                placeholder="Enter area, street or landmark"
                value={addressDraft}
              />
            </label>
            <button
              className="button button--secondary"
              disabled={!addressDraft.trim() || addressDraft.trim() === state.location}
              type="submit"
            >
              Apply
            </button>
          </form>
        </section>

        <section className="discovery-category-strip" aria-labelledby="discovery-categories-title">
          <div className="discovery-strip-heading">
            <h2 id="discovery-categories-title">Explore by category</h2>
            {state.category ? (
              <button onClick={() => updateState({ ...state, category: "" })} type="button">
                Clear category
              </button>
            ) : null}
          </div>
          <div className="discovery-category-chips">
            {data?.categories.map((category) => (
              <button
                aria-pressed={state.category === category.id}
                key={category.id}
                onClick={() => updateState({ ...state, category: category.id })}
                type="button"
              >
                {category.name}
              </button>
            )) ??
              categorySkeletonKeys.map((key) => (
                <span className="skeleton skeleton--chip" key={`category-chip-${key}`} />
              ))}
          </div>
        </section>

        {curatedCollections.length && !state.query && !state.category ? (
          <section className="discovery-curated" aria-label="Curated collections">
            {curatedCollections.map((collection) => (
              <div className="discovery-curated__group" key={collection.id}>
                <SectionHeader description={collection.description} title={collection.title} />
                <div className="discovery-curated__rail">
                  {collection.merchants.map((merchant, merchantIndex) => (
                    <MerchantCard
                      href={merchantDetailHref(merchant.id)}
                      key={merchant.id}
                      merchant={merchant}
                      priority={merchantIndex < 2}
                    />
                  ))}
                </div>
              </div>
            ))}
          </section>
        ) : null}

        <section className="discovery-results" aria-labelledby="result-title">
          <DiscoveryFilterPanel
            availableCuisines={data?.availableCuisines ?? []}
            onChange={updateState}
            onReset={resetFilters}
            state={state}
          />
          <div className="discovery-results__main">
            <div className="discovery-result-heading">
              <div>
                <p>{state.query ? `Results for “${state.query}”` : "Delivery near you"}</p>
                <h2 aria-live="polite" id="result-title">
                  {loading ? "Finding places…" : `${merchants.length} places`}
                </h2>
              </div>
              <DiscoverySortControl onChange={updateState} state={state} />
            </div>

            {error ? (
              <EmptyState
                actionLabel="Try again"
                description="Check the filters or retry the public restaurant service."
                onAction={() => {
                  if (state.simulateError) updateState({ ...state, simulateError: undefined });
                  if (!state.simulateError) setState((current) => ({ ...current }));
                }}
                title="We couldn't load restaurants right now"
              />
            ) : loading ? (
              <div
                className="discovery-merchant-grid"
                role="status"
                aria-label="Loading restaurants"
              >
                {skeletonKeys.map((key) => (
                  <span className="skeleton skeleton--merchant" key={key} />
                ))}
              </div>
            ) : merchants.length ? (
              <div className="discovery-merchant-grid">
                {merchants.map((merchant, index) => (
                  <MerchantCard
                    href={merchantDetailHref(merchant.id)}
                    key={merchant.id}
                    merchant={merchant}
                    priority={index < 4}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                actionLabel="Reset filters"
                description={
                  state.query
                    ? "Try another restaurant, food, or cuisine."
                    : "Try removing one or more filters."
                }
                onAction={resetFilters}
                title={
                  state.query
                    ? `No results for “${state.query}”`
                    : "No restaurants match your filters"
                }
              />
            )}
          </div>
        </section>

        <aside className="discovery-next-step">
          <div>
            <span>Next customer slice</span>
            <strong>Restaurant details and menu</strong>
          </div>
          <Link href="/">Back to the marketplace home</Link>
        </aside>
      </main>
      <Footer />
    </div>
  );
}

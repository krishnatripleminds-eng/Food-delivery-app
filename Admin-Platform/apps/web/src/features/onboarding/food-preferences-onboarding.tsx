"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RemoteImage } from "@/components/ui/remote-image";
import { AuthError } from "@/features/auth/components/auth-components";
import { demoImages } from "@/lib/demo-images";
import { customerAccountService, type FoodPreference } from "@/services/customer-account-service";
import { useAuthSession } from "@/state/auth-session";

const preferences: Array<{ id: FoodPreference; label: string; detail: string; mark: string }> = [
  { id: "VEG", label: "Veg", detail: "Plant-forward picks", mark: "V" },
  { id: "NON_VEG", label: "Non-Veg", detail: "Meat, seafood and more", mark: "N" },
  { id: "BOTH", label: "Both / No preference", detail: "Show me everything", mark: "B" },
];

const interests = [
  "Fast Food",
  "Beverages",
  "Biryani",
  "Pizza",
  "Burgers",
  "Indian",
  "Chinese",
  "South Indian",
  "Desserts",
  "Healthy Food",
  "Snacks",
  "Bakery",
  "Street Food",
];

const interestImages: Record<string, { image: string; alt: string }> = {
  "Fast Food": { image: demoImages.burgerStack, alt: "Stacked burger" },
  Beverages: { image: demoImages.juice, alt: "Fresh fruit drink" },
  Biryani: { image: demoImages.biryani, alt: "Aromatic biryani" },
  Pizza: { image: demoImages.pizza, alt: "Freshly baked pizza" },
  Burgers: { image: demoImages.burger, alt: "Burger with greens" },
  Indian: { image: demoImages.indian, alt: "Indian curry" },
  Chinese: { image: demoImages.noodles, alt: "Chinese noodles" },
  "South Indian": { image: demoImages.dosa, alt: "South Indian dosa" },
  Desserts: { image: demoImages.dessert, alt: "Assorted desserts" },
  "Healthy Food": { image: demoImages.healthy, alt: "Healthy grain bowl" },
  Snacks: { image: demoImages.tacos, alt: "Fresh snack" },
  Bakery: { image: demoImages.dessert, alt: "Bakery treats" },
  "Street Food": { image: demoImages.dumplings, alt: "Street food dumplings" },
};

const preferenceImages: Record<FoodPreference, { image: string; alt: string }> = {
  VEG: { image: demoImages.healthy, alt: "Fresh vegetables" },
  NON_VEG: { image: demoImages.chicken, alt: "Grilled chicken" },
  BOTH: { image: demoImages.indian, alt: "A colourful shared meal" },
};

const heroImages = [
  { image: demoImages.pizzaOven, label: "Pizza", className: "preferences-collage__main" },
  { image: demoImages.biryaniClose, label: "Biryani", className: "preferences-collage__top" },
  { image: demoImages.dessert, label: "Desserts", className: "preferences-collage__bottom" },
];

const railItems = [
  { image: demoImages.pizza, label: "Pizza" },
  { image: demoImages.biryani, label: "Biryani" },
  { image: demoImages.burger, label: "Burgers" },
  { image: demoImages.dessert, label: "Desserts" },
  { image: demoImages.juice, label: "Drinks" },
];

export function FoodPreferencesOnboarding() {
  const router = useRouter();
  const { status } = useAuthSession();
  const [foodPreference, setFoodPreference] = useState<FoodPreference | null>(null);
  const [foodInterests, setFoodInterests] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const stepLabel = foodInterests.length ? "02 / 02 · INTERESTS" : "01 / 02 · FOOD";

  useEffect(() => {
    if (status === "SIGNED_OUT") {
      router.replace("/login?returnTo=/onboarding/preferences");
      return;
    }
    if (status !== "SIGNED_IN") return;
    let active = true;
    void customerAccountService
      .getPreferences()
      .then((existing) => {
        if (!active) return;
        if (existing.preferencesCompleted) {
          router.replace("/");
          return;
        }
        setFoodPreference(existing.foodPreference);
        setFoodInterests(existing.foodInterests);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(reason instanceof Error ? reason.message : "Preferences are unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router, status]);

  function toggleInterest(interest: string) {
    setFoodInterests((current) =>
      current.includes(interest)
        ? current.filter((item) => item !== interest)
        : [...current, interest],
    );
  }

  async function save(skip = false) {
    setError("");
    // Continuing with no explicit diet selection means the customer wants to
    // see the whole catalogue. Do not strand them on this optional step.
    const preferenceToSave = skip ? null : (foodPreference ?? "BOTH");
    setSaving(true);
    try {
      await customerAccountService.updatePreferences({
        foodPreference: preferenceToSave,
        foodInterests: skip ? [] : foodInterests,
      });
      router.replace("/");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "We could not save your preferences.");
    } finally {
      setSaving(false);
    }
  }

  if (status === "LOADING" || loading) {
    return (
      <main className="preferences-page">
        <p className="preferences-loading">Preparing your food experience…</p>
      </main>
    );
  }

  return (
    <main className="preferences-page">
      <header className="preferences-header">
        <Link className="brand" href="/" aria-label="Mealora home">
          <Image className="mealora-logo mealora-logo--compact" src="/mealora-logo.png" alt="Mealora" width={128} height={40} />
          <span className="brand__name">Mealora</span>
        </Link>
        <span className="preferences-progress">{stepLabel}</span>
      </header>
      <div className="preferences-layout">
        <section className="preferences-visual" aria-label="Food discovery preview">
          <div className="preferences-visual__copy">
            <p className="eyebrow">Make it yours</p>
            <h1>
              Your food,
              <br />
              <em>your way.</em>
            </h1>
            <p>Tell us what you love and we’ll make food discovery feel a little more personal.</p>
          </div>
          <div className="preferences-collage">
            {heroImages.map((item) => (
              <figure className={item.className} key={item.label}>
                <RemoteImage
                  alt={item.label}
                  fill
                  priority={item.className === "preferences-collage__main"}
                  sizes="(max-width: 900px) 30vw, 220px"
                  src={item.image}
                />
                <figcaption>{item.label}</figcaption>
              </figure>
            ))}
            <span className="preferences-collage__stamp">
              Good taste
              <br />
              starts here
            </span>
          </div>
          <div className="preferences-rail">
            {railItems.map((item) => (
              <span className="preferences-rail__item" key={item.label}>
                <span>
                  <RemoteImage alt="" fill sizes="34px" src={item.image} />
                </span>
                {item.label}
              </span>
            ))}
          </div>
        </section>
        <section className="preferences-panel" aria-labelledby="preferences-title">
          <div className="preferences-section">
            <p className="eyebrow" id="preferences-title">
              01 · Your everyday pick
            </p>
            <h2>What do you prefer?</h2>
            <div className="preference-choice-grid">
              {preferences.map((item) => (
                <button
                  aria-pressed={foodPreference === item.id}
                  className={`preference-choice${foodPreference === item.id ? " is-selected" : ""}`}
                  key={item.id}
                  onClick={() => setFoodPreference(item.id)}
                  type="button"
                >
                  <span className="preference-choice__mark" aria-hidden="true">
                    <RemoteImage alt="" fill sizes="42px" src={preferenceImages[item.id].image} />
                    <b>{item.mark}</b>
                  </span>
                  <span>
                    <strong>{item.label}</strong>
                    <small>{item.detail}</small>
                  </span>
                  <span className="preference-choice__radio" aria-hidden="true" />
                </button>
              ))}
            </div>
          </div>
          <div className="preferences-section">
            <p className="eyebrow">02 · Your cravings</p>
            <h2>What are you interested in?</h2>
            <div className="interest-grid">
              {interests.map((interest) => (
                <button
                  aria-pressed={foodInterests.includes(interest)}
                  className={`interest-chip${foodInterests.includes(interest) ? " is-selected" : ""}`}
                  key={interest}
                  onClick={() => toggleInterest(interest)}
                  type="button"
                >
                  <span className="interest-chip__image">
                    <RemoteImage
                      alt=""
                      fill
                      sizes="42px"
                      src={interestImages[interest]?.image ?? demoImages.indian}
                    />
                  </span>
                  <span className="interest-chip__label">{interest}</span>
                  <span aria-hidden="true" className="interest-chip__action">
                    {foodInterests.includes(interest) ? "✓" : "+"}
                  </span>
                </button>
              ))}
            </div>
          </div>
          {error ? <AuthError>{error}</AuthError> : null}
          <div className="preferences-action-area">
            <div className="preferences-summary">
              <p className="eyebrow">Your picks</p>
              <strong>
                {foodPreference
                  ? preferences.find((item) => item.id === foodPreference)?.label
                  : "All foods"}
              </strong>
              <span>
                {foodInterests.length
                  ? `${foodInterests.slice(0, 3).join(" · ")}${foodInterests.length > 3 ? ` · +${foodInterests.length - 3}` : ""}`
                  : "No interests selected yet"}
              </span>
            </div>
            <div className="preferences-actions">
              <button
                className="button button--primary"
                disabled={saving}
                onClick={() => void save()}
                type="button"
              >
                {saving ? "Saving…" : "Continue →"}
              </button>
              <button
                className="text-button"
                disabled={saving}
                onClick={() => void save(true)}
                type="button"
              >
                Skip for now
              </button>
            </div>
          </div>
          <p className="preferences-footnote">
            Your preferences stay private to your customer account.
          </p>
        </section>
      </div>
    </main>
  );
}

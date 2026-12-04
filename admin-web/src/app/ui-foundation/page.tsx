"use client";

import { type ReactNode, useState } from "react";
import { RemoteImage } from "@/components/ui/remote-image";
import { demoImages } from "@/lib/demo-images";
import styles from "./page.module.css";

type Diet = "ALL" | "VEG" | "NON-VEG";

const merchants = [
  {
    name: "Spice Garden",
    type: "INDIAN KITCHEN",
    meta: "4.8  ·  25–35 MIN",
    image: demoImages.biryani,
    tag: "OPEN",
  },
  {
    name: "Stone Oven Pizza Co.",
    type: "PIZZERIA",
    meta: "4.6  ·  30–40 MIN",
    image: demoImages.pizzaOven,
    tag: "DELIVERY ACTIVE",
  },
  {
    name: "Green Bowl",
    type: "HEALTHY / VEG",
    meta: "4.9  ·  20–30 MIN",
    image: demoImages.healthy,
    tag: "VEG",
  },
];

const foods = [
  {
    name: "Butter chicken biryani",
    merchant: "Spice Garden",
    price: "₹249",
    image: demoImages.biryaniClose,
    diet: "NON-VEG",
  },
  {
    name: "Wild mushroom pizza",
    merchant: "Stone Oven Pizza Co.",
    price: "₹329",
    image: demoImages.pizza,
    diet: "VEG",
  },
  {
    name: "Citrus grain bowl",
    merchant: "Green Bowl",
    price: "₹219",
    image: demoImages.salad,
    diet: "VEG",
  },
];

function PinIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M12 21s7-6.1 7-12A7 7 0 0 0 5 9c0 5.9 7 12 7 12Z" />
      <circle cx="12" cy="9" r="2.2" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <circle cx="10.8" cy="10.8" r="6.5" />
      <path d="m16 16 5 5" />
    </svg>
  );
}

function ArrowIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  );
}

function StatusLabel({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: "neutral" | "live" | "accent";
}) {
  return (
    <span className={`${styles.status} ${styles[`status--${tone}`]}`}>
      <span className={styles.statusDot} />
      {children}
    </span>
  );
}

function SectionKicker({ index, children }: { index: string; children: ReactNode }) {
  return (
    <div className={styles.kicker}>
      <span>{index}</span>
      <span>{children}</span>
    </div>
  );
}

export default function UiFoundationPage() {
  const [diet, setDiet] = useState<Diet>("ALL");
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState(false);
  const visibleFoods = foods
    .filter((food) => diet === "ALL" || food.diet === diet)
    .filter((food) => `${food.name} ${food.merchant}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <main className={styles.page}>
      <header className={styles.topbar}>
        <a className={styles.brand} href="#top" aria-label="Food delivery foundation home">
          <span className={styles.brandMark}>FD</span>
          <span>FOOD / DELIVERY</span>
        </a>
        <div className={styles.topMeta}>
          <StatusLabel tone="live">SYSTEM READY</StatusLabel>
          <span className={styles.mono}>FOUNDATION / 01</span>
        </div>
        <button
          className={styles.menuButton}
          type="button"
          onClick={() => setSaved((value) => !value)}
          aria-pressed={saved}
        >
          {saved ? "SAVED" : "SAVE VIEW"}
          <ArrowIcon />
        </button>
      </header>

      <section className={styles.hero} id="top">
        <div className={styles.heroCopy}>
          <SectionKicker index="00 / DISCOVER">A product design foundation</SectionKicker>
          <h1>
            Good food,
            <br />
            <em>right here.</em>
          </h1>
          <p className={styles.heroIntro}>
            A tactile marketplace language for restaurants, orders, and the people moving them.
          </p>
          <div className={styles.heroActions}>
            <a className={styles.primaryButton} href="#cells">
              Explore the system <ArrowIcon />
            </a>
            <span className={styles.heroNote}>REAL FOOD / CLEAR STATUS / ZERO FRICTION</span>
          </div>
        </div>
        <div className={styles.heroVisual}>
          <RemoteImage
            src={demoImages.burgerStack}
            alt="A stacked burger with greens and sauce"
            fill
            priority
            sizes="(max-width: 700px) 100vw, 48vw"
            style={{ objectFit: "cover" }}
          />
          <div className={styles.heroOverlay}>
            <span>FEATURED / TONIGHT</span>
            <strong>Find your next favourite.</strong>
          </div>
        </div>
      </section>

      <section className={styles.controlBand} aria-label="Marketplace controls">
        <div className={styles.controlGroup}>
          <span className={styles.controlLabel}>DELIVER TO</span>
          <button className={styles.locationButton} type="button">
            <PinIcon />
            <span>Indiranagar, Bengaluru</span>
            <span className={styles.chevron}>↘</span>
          </button>
        </div>
        <label className={styles.searchControl}>
          <SearchIcon />
          <span className={styles.srOnly}>Search food or restaurants</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search food, restaurants, cuisines"
          />
        </label>
        <fieldset className={styles.dietToggle} aria-label="Dietary filter">
          {(["ALL", "VEG", "NON-VEG"] as Diet[]).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={diet === option}
              onClick={() => setDiet(option)}
            >
              {option}
            </button>
          ))}
        </fieldset>
      </section>

      <section className={styles.section} id="cells">
        <div className={styles.sectionHeader}>
          <div>
            <SectionKicker index="01 / MERCHANT CELLS">Near you</SectionKicker>
            <h2>Restaurants in your rhythm.</h2>
          </div>
          <span className={styles.sectionAside}>03 / CURATED PICKS</span>
        </div>
        <div className={styles.merchantGrid}>
          {merchants.map((merchant) => (
            <article className={styles.merchantCell} key={merchant.name}>
              <div className={styles.imageFrame}>
                <RemoteImage
                  src={merchant.image}
                  alt={`${merchant.name} food`}
                  fill
                  sizes="(max-width: 700px) 92vw, 30vw"
                  style={{ objectFit: "cover" }}
                />
                <span className={styles.imageIndex}>0{merchants.indexOf(merchant) + 1}</span>
              </div>
              <div className={styles.cellBody}>
                <div className={styles.cellTop}>
                  <span className={styles.cellType}>{merchant.type}</span>
                  <StatusLabel
                    tone={
                      merchant.tag === "DELIVERY ACTIVE"
                        ? "live"
                        : merchant.tag === "VEG"
                          ? "accent"
                          : "neutral"
                    }
                  >
                    {merchant.tag}
                  </StatusLabel>
                </div>
                <h3>{merchant.name}</h3>
                <p>
                  {merchant.meta} <span className={styles.dotSep}>·</span> ₹40 delivery
                </p>
                <a href="#food" className={styles.cellLink}>
                  View menu <ArrowIcon />
                </a>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionDark}`} id="food">
        <div className={styles.sectionHeader}>
          <div>
            <SectionKicker index="02 / FOOD CELLS">Popular tonight</SectionKicker>
            <h2>
              Small decisions.
              <br />
              Better dinners.
            </h2>
          </div>
          <span className={styles.sectionAside}>FILTER / {diet}</span>
        </div>
        <div className={styles.foodGrid}>
          {visibleFoods.map((food) => (
            <article className={styles.foodCell} key={food.name}>
              <div className={styles.foodImage}>
                <RemoteImage
                  src={food.image}
                  alt={food.name}
                  fill
                  sizes="(max-width: 700px) 84vw, 26vw"
                  style={{ objectFit: "cover" }}
                />
                <span className={food.diet === "VEG" ? styles.vegMark : styles.nonVegMark}>
                  {food.diet}
                </span>
              </div>
              <div className={styles.foodInfo}>
                <div>
                  <h3>{food.name}</h3>
                  <p>{food.merchant}</p>
                </div>
                <strong>{food.price}</strong>
              </div>
            </article>
          ))}
        </div>
        {visibleFoods.length === 0 && (
          <p className={styles.empty}>No cells match that search. Try a different plate.</p>
        )}
      </section>

      <section className={styles.splitSection}>
        <div>
          <SectionKicker index="03 / OFFER CELL">A little extra</SectionKicker>
          <h2>20% off selected restaurants.</h2>
          <p>Offers should feel useful, visible, and easy to understand at a glance.</p>
          <a className={styles.textLink} href="#cells">
            See all offers <ArrowIcon />
          </a>
        </div>
        <div className={styles.offerCell}>
          <span className={styles.offerStamp}>OFFER / 20%</span>
          <strong>
            DINNER
            <br />
            PLANS
          </strong>
          <span className={styles.offerFoot}>VALID TONIGHT / CODE: FIRSTBITE</span>
        </div>
      </section>

      <section className={styles.trackingSection}>
        <div>
          <SectionKicker index="04 / ORDER STATUS CELL">Your order</SectionKicker>
          <h2>
            Kitchen to doorstep,
            <br />
            <em>in clear steps.</em>
          </h2>
        </div>
        <div className={styles.orderCard}>
          <div className={styles.orderTop}>
            <span className={styles.mono}>ORDER / FD-10484</span>
            <StatusLabel tone="live">OUT FOR DELIVERY</StatusLabel>
          </div>
          <div className={styles.progress}>
            <span className={styles.progressDone} />
            <span className={styles.progressDone} />
            <span className={styles.progressLive} />
            <span />
          </div>
          <div className={styles.orderSteps}>
            <span>CONFIRMED</span>
            <span>PREPARING</span>
            <strong>ON THE WAY</strong>
            <span>DELIVERED</span>
          </div>
          <p>Delivery partner is 8 minutes away.</p>
          <button className={styles.darkButton} type="button">
            Track order <ArrowIcon />
          </button>
        </div>
      </section>

      <footer className={styles.footer}>
        <span className={styles.brand}>
          <span className={styles.brandMark}>FD</span>
          <span>FOOD / DELIVERY</span>
        </span>
        <span className={styles.mono}>A FOUNDATION FOR BETTER ORDERS</span>
        <span className={styles.mono}>UI-FOUNDATION / 2026</span>
      </footer>
    </main>
  );
}

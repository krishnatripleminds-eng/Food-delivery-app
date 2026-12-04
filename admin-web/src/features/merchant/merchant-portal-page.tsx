"use client";

import { type ReactNode, useState } from "react";
import { OperationsShell } from "@/features/operations/operations-foundation";
import { MerchantComplianceOnboarding } from "./merchant-compliance-onboarding";
import styles from "./merchant-portal.module.css";

export type MerchantSection =
  | "dashboard"
  | "onboarding"
  | "profile"
  | "menu"
  | "categories"
  | "items"
  | "orders"
  | "order-detail"
  | "offers"
  | "staff"
  | "sales"
  | "earnings"
  | "documents"
  | "settings";
type BusinessType = "RESTAURANT" | "HOTEL";

const statuses = [
  "DRAFT",
  "SUBMITTED",
  "UNDER_REVIEW",
  "APPROVED",
  "REJECTED",
  "SUSPENDED",
] as const;
const items = [
  {
    name: "Butter chicken biryani",
    category: "Main course",
    price: "₹249",
    diet: "NON-VEG",
    available: true,
  },
  { name: "Wild mushroom pizza", category: "Pizza", price: "₹329", diet: "VEG", available: true },
  { name: "Garlic herb bread", category: "Sides", price: "₹149", diet: "VEG", available: false },
];

function Section({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHead}>
        <div>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h2>{title}</h2>
        </div>
      </div>
      {children}
    </section>
  );
}

function MerchantTable({ kind }: { kind: "items" | "orders" | "offers" | "staff" | "documents" }) {
  const rows =
    kind === "items"
      ? items.map((item) => [
          item.name,
          item.category,
          item.price,
          item.diet,
          item.available ? "AVAILABLE" : "UNAVAILABLE",
        ])
      : kind === "orders"
        ? [
            ["#10484", "2 items", "₹598", "PREPARING", "Today, 12:42"],
            ["#10479", "4 items", "₹1,120", "READY", "Today, 12:18"],
            ["#10465", "1 item", "₹249", "COMPLETED", "Yesterday"],
          ]
        : kind === "offers"
          ? [
              ["Welcome offer", "₹100 off", "₹499 min", "ACTIVE", "30 Sep–30 Oct"],
              ["Lunch window", "20% off", "₹299 min", "SCHEDULED", "Next week"],
              ["Old weekend", "₹80 off", "₹399 min", "EXPIRED", "Aug 2026"],
            ]
          : kind === "staff"
            ? [
                ["Ananya Rao", "Kitchen lead", "Orders, menu", "ACTIVE", "Merchant staff"],
                ["Rohan Das", "Prep staff", "Orders", "ACTIVE", "Merchant staff"],
                ["Meera Shah", "Front desk", "Orders", "INACTIVE", "Merchant staff"],
              ]
            : [
                ["FSSAI licence", "Business document", "UNDER_REVIEW", "Expires 2027", "Replace"],
                ["PAN / tax record", "Commercial", "APPROVED", "Expires 2028", "View"],
                ["Bank proof", "Payout", "DRAFT", "Not submitted", "Upload"],
              ];
  const headings =
    kind === "items"
      ? ["Item", "Category", "Price", "Diet", "Status"]
      : kind === "orders"
        ? ["Order", "Summary", "Total", "State", "Placed"]
        : kind === "offers"
          ? ["Offer", "Discount", "Minimum", "Status", "Validity"]
          : kind === "staff"
            ? ["Name", "Role", "Access", "Status", "Scope"]
            : ["Document", "Type", "Verification", "Expiry", "Action"];
  return (
    <div className={styles.tableWrap}>
      <table>
        <thead>
          <tr>
            {headings.map((heading) => (
              <th key={heading}>{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={String(row[0])}>
              {row.map((cell, index) => (
                <td key={`${row[0]}-${String(cell)}`}>
                  <span className={index === row.length - 2 ? styles.statusText : undefined}>
                    {cell}
                  </span>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MerchantPortalPage({ section }: { section: MerchantSection }) {
  const [businessType, setBusinessType] = useState<BusinessType>("RESTAURANT");
  const [onboardingStatus, setOnboardingStatus] = useState<(typeof statuses)[number]>("DRAFT");
  const isHotel = businessType === "HOTEL";
  const labels = {
    menu: isHotel ? "Dining catalog" : "Menu",
    item: isHotel ? "Dish" : "Food item",
    hours: isHotel ? "Service hours" : "Restaurant hours",
  };

  if (section === "onboarding") return <MerchantComplianceOnboarding />;

  if ((section as string) === "onboarding")
    return (
      <OperationsShell
        portal="partner"
        eyebrow="MERCHANT / ONBOARDING"
        title="Set up your business, step by step."
        description="A structured frontend flow for preparing a merchant profile for review."
      >
        <div className={styles.onboarding}>
          <div className={styles.stepRail}>
            {[
              "Business type",
              "Business details",
              "Location",
              "Operations",
              "Documents",
              "Commercial",
              "Review",
              "Submit",
            ].map((step, i) => (
              <div className={i === 0 ? styles.stepActive : styles.step} key={step}>
                <span>0{i + 1}</span>
                {step}
              </div>
            ))}
          </div>
          <div className={styles.formPanel}>
            <div className={styles.statusBar}>
              <span>APPLICATION STATUS</span>
              <select
                aria-label="Onboarding status"
                value={onboardingStatus}
                onChange={(e) => setOnboardingStatus(e.target.value as (typeof statuses)[number])}
              >
                {statuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </div>
            <fieldset>
              <legend>Business type</legend>
              <div className={styles.choiceGrid}>
                <label
                  className={businessType === "RESTAURANT" ? styles.choiceActive : styles.choice}
                >
                  <input
                    type="radio"
                    name="businessType"
                    checked={businessType === "RESTAURANT"}
                    onChange={() => setBusinessType("RESTAURANT")}
                  />
                  Restaurant<span>Food delivery and dine-in commerce.</span>
                </label>
                <label className={businessType === "HOTEL" ? styles.choiceActive : styles.choice}>
                  <input
                    type="radio"
                    name="businessType"
                    checked={businessType === "HOTEL"}
                    onChange={() => setBusinessType("HOTEL")}
                  />
                  Hotel<span>Hotel kitchen and dining catalog.</span>
                </label>
              </div>
            </fieldset>
            <div className={styles.formGrid}>
              <label>
                Business name
                <input placeholder={isHotel ? "Hotel name" : "Restaurant name"} />
              </label>
              <label>
                Display name
                <input placeholder="Customer-facing name" />
              </label>
              <label>
                Description
                <textarea placeholder="Describe your business" />
              </label>
              <label>
                Contact email
                <input type="email" placeholder="team@example.com" />
              </label>
              <label>
                City
                <input placeholder="Bengaluru" />
              </label>
              <label>
                Postal / PIN code
                <input placeholder="560038" />
              </label>
            </div>
            <div className={styles.formActions}>
              <button className={styles.primaryButton} type="button">
                Save draft
              </button>
              <button className={styles.secondaryButton} type="button">
                Continue to review
              </button>
            </div>
            <p className={styles.readOnlyNote}>
              Mock frontend only. Submission, approval, document processing, and persistence are not
              connected.
            </p>
          </div>
        </div>
      </OperationsShell>
    );

  const pageMap: Record<
    Exclude<MerchantSection, "dashboard" | "onboarding">,
    { title: string; eyebrow: string; description: string }
  > = {
    profile: {
      title: "Your business, clearly represented.",
      eyebrow: "03 / PROFILE",
      description: "Identity, location, operations, and status for this merchant context.",
    },
    menu: {
      title: `${labels.menu} at a glance.`,
      eyebrow: "04 / MENU",
      description: "Keep the catalog legible, available, and ready for customer discovery.",
    },
    categories: {
      title: "Shape the catalog structure.",
      eyebrow: "04A / CATEGORIES",
      description: `Organize ${labels.menu.toLowerCase()} into clear customer-facing groups.`,
    },
    items: {
      title: `Manage every ${labels.item.toLowerCase()}.`,
      eyebrow: "04B / ITEMS",
      description: "Availability and pricing presentation for the merchant catalog.",
    },
    orders: {
      title: "Keep the next order moving.",
      eyebrow: "05 / ORDERS",
      description: "A merchant-scoped queue for preparation and fulfillment context.",
    },
    "order-detail": {
      title: "Order #10484",
      eyebrow: "05A / ORDER DETAIL",
      description: "Only the order information needed to fulfill this merchant order.",
    },
    offers: {
      title: "Offers for this business.",
      eyebrow: "06 / OFFERS",
      description: "Merchant-scoped offers, validity, and applicability.",
    },
    staff: {
      title: "Your staff, your business.",
      eyebrow: "07 / STAFF",
      description: "Merchant-scoped worker context ready for future RBAC.",
    },
    sales: {
      title: "Understand your sales rhythm.",
      eyebrow: "08 / SALES",
      description: "A focused business summary, not a decorative analytics platform.",
    },
    earnings: {
      title: "Financial visibility, without execution.",
      eyebrow: "09 / EARNINGS",
      description: "Balance and payout presentation for this merchant only.",
    },
    documents: {
      title: "Keep business records ready.",
      eyebrow: "10 / DOCUMENTS",
      description: "Document status and expiry visibility for merchant review.",
    },
    settings: {
      title: "Preferences for this business.",
      eyebrow: "11 / SETTINGS",
      description: "Merchant-scoped operating and notification preferences.",
    },
  };
  if (section !== "dashboard") {
    const page = pageMap[section];
    return (
      <OperationsShell
        portal="partner"
        eyebrow={page.eyebrow}
        title={page.title}
        description={page.description}
      >
        <MerchantSectionContent section={section} labels={labels} />
      </OperationsShell>
    );
  }
  return (
    <OperationsShell
      portal="partner"
      eyebrow="MERCHANT / OVERVIEW"
      title="Run your business with clarity."
      description="A commerce-first workspace for restaurant and hotel operators."
    >
      <div className={styles.metricGrid}>
        <article className={styles.metric}>
          <span>STORE STATUS</span>
          <strong>OPEN</strong>
          <small>Indiranagar · {isHotel ? "Hotel kitchen" : "Restaurant"}</small>
        </article>
        <article className={styles.metric}>
          <span>TODAY'S ORDERS</span>
          <strong>24</strong>
          <small>8 awaiting action</small>
        </article>
        <article className={styles.metric}>
          <span>TODAY'S SALES</span>
          <strong>₹8,420</strong>
          <small>Mock read-only summary</small>
        </article>
      </div>
      <div className={styles.dashboardGrid}>
        <Section eyebrow="01 / QUEUE" title="Orders awaiting action">
          <MerchantTable kind="orders" />
        </Section>
        <Section eyebrow="02 / HEALTH" title={`${labels.menu} status`}>
          <div className={styles.alertList}>
            <p>
              <strong>3</strong> items unavailable
            </p>
            <p>
              <strong>2</strong> categories need review
            </p>
            <p>
              <strong>1</strong> document under review
            </p>
          </div>
        </Section>
        <Section eyebrow="03 / QUICK ACTIONS" title="Useful next steps">
          <div className={styles.quickGrid}>
            <button type="button">Add {labels.item}</button>
            <button type="button">Update hours</button>
            <button type="button">Review documents</button>
          </div>
        </Section>
      </div>
    </OperationsShell>
  );
}

function MerchantSectionContent({
  section,
  labels,
}: {
  section: MerchantSection;
  labels: { menu: string; item: string; hours: string };
}) {
  if (section === "profile")
    return (
      <div className={styles.profileGrid}>
        <Section eyebrow="IDENTITY" title="Business identity">
          <div className={styles.detailList}>
            <p>
              <span>Business type</span>
              <strong>Restaurant</strong>
            </p>
            <p>
              <span>Display name</span>
              <strong>Spice Garden</strong>
            </p>
            <p>
              <span>Status</span>
              <strong className={styles.statusText}>APPROVED</strong>
            </p>
            <p>
              <span>Contact</span>
              <strong>team@spicegarden.demo</strong>
            </p>
          </div>
        </Section>
        <Section eyebrow="OPERATIONS" title={labels.hours}>
          <div className={styles.detailList}>
            <p>
              <span>Monday–Sunday</span>
              <strong>11:00 – 23:00</strong>
            </p>
            <p>
              <span>Preparation</span>
              <strong>25–35 minutes</strong>
            </p>
            <p>
              <span>Address</span>
              <strong>Indiranagar, Bengaluru</strong>
            </p>
          </div>
        </Section>
      </div>
    );
  if (section === "menu")
    return (
      <div className={styles.metricGrid}>
        <article className={styles.metric}>
          <span>CATEGORIES</span>
          <strong>6</strong>
          <small>Organized groups</small>
        </article>
        <article className={styles.metric}>
          <span>TOTAL ITEMS</span>
          <strong>42</strong>
          <small>Across the catalog</small>
        </article>
        <article className={styles.metric}>
          <span>AVAILABLE</span>
          <strong>39</strong>
          <small>3 need attention</small>
        </article>
        <Section eyebrow="RECENT ACTIVITY" title="Catalog updates">
          <MerchantTable kind="items" />
        </Section>
      </div>
    );
  if (section === "categories")
    return (
      <Section eyebrow="CATEGORY LIST" title="Menu categories">
        <MerchantTable kind="items" />
      </Section>
    );
  if (section === "items")
    return (
      <Section eyebrow="ITEM LIST" title={`All ${labels.item.toLowerCase()}s`}>
        <div className={styles.toolbar}>
          <input
            aria-label="Search menu items"
            placeholder={`Search ${labels.item.toLowerCase()}s`}
          />
          <button className={styles.primaryButton} type="button">
            Create {labels.item}
          </button>
        </div>
        <MerchantTable kind="items" />
      </Section>
    );
  if (section === "orders")
    return (
      <Section eyebrow="ORDER QUEUE" title="Merchant orders">
        <MerchantTable kind="orders" />
      </Section>
    );
  if (section === "order-detail")
    return (
      <div className={styles.profileGrid}>
        <Section eyebrow="ORDER #10484" title="Butter chicken biryani × 2">
          <div className={styles.detailList}>
            <p>
              <span>Preparation state</span>
              <strong className={styles.statusText}>PREPARING</strong>
            </p>
            <p>
              <span>Placed</span>
              <strong>Today, 12:42</strong>
            </p>
            <p>
              <span>Total</span>
              <strong>₹598</strong>
            </p>
            <p>
              <span>Delivery status</span>
              <strong>Partner assigned</strong>
            </p>
          </div>
        </Section>
        <Section eyebrow="FULFILLMENT" title="Actions">
          <p className={styles.readOnlyNote}>
            State transitions are intentionally read-only in this frontend phase.
          </p>
          <button className={styles.secondaryButton} type="button">
            View customer-safe summary
          </button>
        </Section>
      </div>
    );
  if (section === "offers")
    return (
      <Section eyebrow="MERCHANT OFFERS" title="Offers for Spice Garden">
        <MerchantTable kind="offers" />
      </Section>
    );
  if (section === "staff")
    return (
      <Section eyebrow="MERCHANT STAFF" title="Workers in this business">
        <div className={styles.toolbar}>
          <span className={styles.readOnlyNote}>Scoped to this merchant only.</span>
          <button className={styles.primaryButton} type="button">
            Add worker
          </button>
        </div>
        <MerchantTable kind="staff" />
      </Section>
    );
  if (section === "sales")
    return (
      <div className={styles.metricGrid}>
        <article className={styles.metric}>
          <span>ORDERS</span>
          <strong>248</strong>
          <small>Selected period</small>
        </article>
        <article className={styles.metric}>
          <span>GROSS SALES</span>
          <strong>₹84,200</strong>
          <small>Before discounts</small>
        </article>
        <article className={styles.metric}>
          <span>AVERAGE ORDER</span>
          <strong>₹339</strong>
          <small>Mock read-only</small>
        </article>
        <Section eyebrow="TREND" title="Sales summary">
          <div className={styles.trend}>
            <span style={{ height: "45%" }} />
            <span style={{ height: "70%" }} />
            <span style={{ height: "52%" }} />
            <span style={{ height: "88%" }} />
            <span style={{ height: "64%" }} />
            <span style={{ height: "94%" }} />
          </div>
        </Section>
      </div>
    );
  if (section === "earnings")
    return (
      <div className={styles.metricGrid}>
        <article className={styles.metric}>
          <span>AVAILABLE BALANCE</span>
          <strong>₹12,840</strong>
          <small>Visibility only</small>
        </article>
        <article className={styles.metric}>
          <span>PENDING</span>
          <strong>₹8,420</strong>
          <small>Awaiting settlement</small>
        </article>
        <article className={styles.metric}>
          <span>SETTLED</span>
          <strong>₹1.2L</strong>
          <small>Selected period</small>
        </article>
        <Section eyebrow="PAYOUT HISTORY" title="Recent settlements">
          <MerchantTable kind="orders" />
        </Section>
      </div>
    );
  if (section === "documents")
    return (
      <Section eyebrow="BUSINESS RECORDS" title="Documents">
        <div className={styles.toolbar}>
          <span className={styles.readOnlyNote}>Upload and verification are placeholders.</span>
          <button className={styles.primaryButton} type="button">
            Upload document
          </button>
        </div>
        <MerchantTable kind="documents" />
      </Section>
    );
  return (
    <Section eyebrow="PREFERENCES" title="Merchant settings">
      <div className={styles.formGrid}>
        <label>
          Business notifications
          <select defaultValue="important">
            <option value="important">Important only</option>
            <option value="all">All activity</option>
          </select>
        </label>
        <label>
          Order sound
          <select defaultValue="on">
            <option value="on">On</option>
            <option value="off">Off</option>
          </select>
        </label>
        <label>
          Default preparation time
          <input defaultValue="30 minutes" />
        </label>
        <label>
          Public business status
          <select defaultValue="open">
            <option value="open">Open</option>
            <option value="closed">Closed</option>
          </select>
        </label>
      </div>
      <p className={styles.readOnlyNote}>Settings are presentation-only until the backend phase.</p>
    </Section>
  );
}

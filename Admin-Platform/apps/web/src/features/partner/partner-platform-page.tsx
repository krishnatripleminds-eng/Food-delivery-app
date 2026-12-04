"use client";

import Image from "next/image";
import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { MerchantComplianceOnboarding } from "@/features/merchant/merchant-compliance-onboarding";
import { OperationsShell } from "@/features/operations/operations-foundation";
import {
  MerchantDeliveryTracking,
  NearbyDeliveryPartners,
} from "@/features/delivery/delivery-monitoring";
import { ServiceZoneMap } from "@/components/ui/service-zone-map";
import { FilterIcon, LocationIcon, UtensilsIcon } from "@/components/ui/icons";
import { formatCartMoney } from "@/services/cart-service";
import {
  assignDemoGuestOrder,
  DEMO_GUEST_ORDER_UPDATED_EVENT,
  isDemoGuestOrder,
  syncDemoGuestOrder,
  updateDemoGuestOrderStatus,
} from "@/services/demo-guest-order-service";
import {
  type PartnerAccount,
  PartnerApiError,
  type PartnerLocation,
  type PartnerMenu,
  type PartnerOrder,
  type PartnerRestaurant,
  type PartnerSection,
  type CustomerProfileSummary,
  partnerApiService,
} from "@/services/partner-api-service";
import { useAuthSession } from "@/state/auth-session";
import styles from "./partner-platform.module.css";
import {
  usePartnerAccount,
  usePartnerOrder,
  usePartnerOrders,
  usePartnerServiceZones,
  useAssignDeliveryPartner,
  useSavePartnerDeliveryRadius,
  useTransitionPartnerOrder,
} from "./hooks/use-partner-service-zones";
import { usePartnerReviews } from "./hooks/use-partner-reviews";
import type { DeliveryReview } from "@/services/review-service";
import { reviewApiService } from "@/services/review-api-service";

const pageCopy: Record<PartnerSection, { eyebrow: string; title: string; description: string }> = {
  dashboard: {
    eyebrow: "Restaurant Partner / Overview",
    title: "Your restaurant, operationally clear.",
    description: "Approval, publication, menu health, and next actions in one private workspace.",
  },
  onboarding: {
    eyebrow: "Restaurant Partner / Onboarding",
    title: "Prepare your business for review.",
    description: "The existing compliance journey, retained inside the dedicated Partner product.",
  },
  delivery: {
    eyebrow: "Restaurant Partner / Delivery",
    title: "Find the right delivery partner.",
    description: "Monitor nearby couriers, check availability, and match each order to its customer destination.",
  },
  profile: {
    eyebrow: "Restaurant Partner / Profile",
    title: "Control what customers see.",
    description: "Public restaurant identity is separated from private owner and compliance data.",
  },
  locations: {
    eyebrow: "Restaurant Partner / Locations",
    title: "Manage service locations.",
    description: "Global addresses and coordinates, ready for a simple multi-location future.",
  },
  "service-zones": {
    eyebrow: "Restaurant Partner / Service Zones",
    title: "Know where you can deliver.",
    description: "View the active geofencing areas that currently support customer delivery.",
  },
  menu: {
    eyebrow: "Restaurant Partner / Menu",
    title: "Create your menu.",
    description: "Add food and drinks, choose their categories, and submit each item for Admin approval.",
  },
  catalog: {
    eyebrow: "Restaurant Partner / Catalog",
    title: "Review your approved catalog.",
    description: "Manage categories, menu items, availability, and approval states in one dedicated catalog workspace.",
  },
  categories: {
    eyebrow: "Restaurant Partner / Categories",
    title: "Shape your menu structure.",
    description: "Create ordered customer-facing groups without duplicating catalog data.",
  },
  items: {
    eyebrow: "Restaurant Partner / Items",
    title: "Manage every menu item.",
    description: "Prices use integer minor units and the server remains authoritative.",
  },
  orders: {
    eyebrow: "Restaurant Partner / Orders",
    title: "Restaurant-side orders.",
    description: "Accept incoming orders, manage preparation, and release them for delivery.",
  },
  "delivered-orders": {
    eyebrow: "Restaurant Partner / Delivered",
    title: "Delivered orders.",
    description: "Review completed orders separately from the live restaurant queue.",
  },
  "order-detail": {
    eyebrow: "Restaurant Partner / Order",
    title: "Order detail.",
    description: "Only partner-scoped fulfillment information will appear here.",
  },
  reviews: {
    eyebrow: "Restaurant Partner / Reviews",
    title: "Hear from every customer.",
    description: "Read restaurant and delivery feedback together so your team can improve the full experience.",
  },
  offers: {
    eyebrow: "Restaurant Partner / Offers",
    title: "Restaurant-level offers.",
    description: "The boundary is reserved without introducing a pricing rules engine.",
  },
  staff: {
    eyebrow: "Restaurant Partner / Staff",
    title: "Keep access restaurant-scoped.",
    description: "Worker access remains separate from customer accounts and platform Admin.",
  },
  sales: {
    eyebrow: "Restaurant Partner / Sales",
    title: "Understand the essentials.",
    description: "Basic restaurant-scoped summaries only; platform analytics stay with Admin.",
  },
  earnings: {
    eyebrow: "Restaurant Partner / Earnings",
    title: "Private financial visibility.",
    description: "Payout execution and settlements are intentionally outside this phase.",
  },
  documents: {
    eyebrow: "Restaurant Partner / Documents",
    title: "Track submitted business records.",
    description: "Partners can submit records but cannot verify or approve themselves.",
  },
  compliance: {
    eyebrow: "Restaurant Partner / Compliance",
    title: "Know where review stands.",
    description: "Admin approval remains an independent, server-controlled gate.",
  },
  settings: {
    eyebrow: "Restaurant Partner / Settings",
    title: "Restaurant preferences.",
    description: "A focused set of operational controls, not a maze of settings pages.",
  },
};

const demoPartnerOrder: PartnerOrder = {
  id: "demo-partner-order-1001",
  orderNumber: "DEMO-1001",
  merchant: {
    id: "demo-restaurant",
    name: "Green Bowl Kitchen",
    businessType: "RESTAURANT",
    image: "/mealora-logo.png",
    imageAlt: "Green Bowl Kitchen",
    area: "Indiranagar",
  },
  items: [{
    id: "demo-order-item-1001",
    menuItemId: "demo-menu-item-1001",
    merchantId: "demo-restaurant",
    merchantName: "Green Bowl Kitchen",
    merchantBusinessType: "RESTAURANT",
    merchantEtaLabel: "25–35 min",
    merchantDeliveryFeeMinor: 0,
    name: "Paneer millet bowl",
    image: "/mealora-logo.png",
    imageAlt: "Paneer millet bowl",
    foodType: "VEG",
    basePriceMinor: 29900,
    quantity: 1,
    selectedCustomizations: [],
    customizationTotalMinor: 0,
    unitPriceMinor: 29900,
    lineTotalMinor: 29900,
  }],
  status: "READY_FOR_PICKUP",
  placedAt: "2026-10-14T14:00:00.000Z",
  placedAtLabel: "Today, 2:00 pm",
  updatedAtLabel: "Updated just now",
  estimatedDeliveryTime: "25–35 min",
  deliveryAddress: {
    id: "demo-address-1001",
    label: "HOME",
    recipientName: "Aarav Sharma",
    phone: "+91 90000 10002",
    addressLine1: "24 5th Cross",
    addressLine2: "Koramangala",
    city: "Bengaluru",
    state: "Karnataka",
    postalCode: "560034",
    deliveryInstructions: "Call at the gate.",
    isDefault: true,
  },
  deliveryInstructions: "Call at the gate.",
  paymentMethod: "COD",
  paymentState: "PAYMENT_NOT_REQUIRED",
  totals: {
    subtotalMinor: 29900,
    discountMinor: 0,
    deliveryFeeMinor: 0,
    platformFeeMinor: 20,
    taxMinor: 15,
    finalTotalMinor: 29935,
  },
};

function useSharedDemoOrder(restaurant: PartnerRestaurant) {
  const [order, setOrder] = useState<PartnerOrder | null>(null);

  useEffect(() => {
    async function sync() {
      const candidate = await syncDemoGuestOrder();
      const isForThisRestaurant =
        candidate?.merchant.id === restaurant.id || candidate?.merchant.name === restaurant.displayName;
      setOrder(isForThisRestaurant ? candidate : null);
    }

    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(DEMO_GUEST_ORDER_UPDATED_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(DEMO_GUEST_ORDER_UPDATED_EVENT, sync);
    };
  }, [restaurant.id, restaurant.displayName]);

  return order;
}

export function RestaurantPartnerPlatformPage({
  section,
  orderId,
}: {
  section: PartnerSection;
  orderId?: string;
}) {
  const session = useAuthSession();
  const accountQuery = usePartnerAccount(session.status === "SIGNED_IN");
  const account = accountQuery.data ?? null;
  const loading = accountQuery.isLoading;
  const error =
    accountQuery.error instanceof PartnerApiError
      ? accountQuery.error.message
      : accountQuery.error instanceof Error
        ? accountQuery.error.message
        : null;
  const load = useCallback(async () => {
    await accountQuery.refetch();
  }, [accountQuery]);

  if (session.status === "LOADING" || loading) {
    return (
      <AccessState
        title="Checking partner access…"
        body="Verifying identity and restaurant scope."
      />
    );
  }
  if (session.status === "SIGNED_OUT") {
    return <PublicPartnerLanding />;
  }
  if (error || !account) {
    const needsMerchantAccess =
      session.role !== "MERCHANT" || error?.toLocaleLowerCase().includes("merchant");
    const accessBody =
      needsMerchantAccess && !error
        ? "Sign in with a Restaurant Partner account to open this private workspace."
        : (error ?? "Your account does not have Restaurant Partner access.");
    return (
      <AccessState
        title="Partner access unavailable"
        body={accessBody}
        action={
          <div className={styles.gateActions}>
            {needsMerchantAccess ? (
              <Link className={styles.primary} href="/login?role=merchant&continue=partner">
                Continue as restaurant partner
              </Link>
            ) : null}
            <button className={styles.secondary} onClick={() => void load()} type="button">
              Retry
            </button>
          </div>
        }
      />
    );
  }
  const restaurant = account.restaurants[0];
  if (restaurant?.approvalStatus === "DRAFT") {
    return (
      <MerchantComplianceOnboarding
        onSubmit={async () => {
          await partnerApiService.submitRestaurant(restaurant.id);
          await load();
        }}
      />
    );
  }
  if (section === "onboarding") {
    return restaurant ? (
      <MerchantComplianceOnboarding
        onSubmit={async () => {
          await partnerApiService.submitRestaurant(restaurant.id);
          await load();
        }}
      />
    ) : (
      <PartnerWorkspace account={account} onRefresh={load} orderId={orderId} section={section} />
    );
  }
  return (
    <PartnerWorkspace account={account} onRefresh={load} orderId={orderId} section={section} />
  );
}

function PublicPartnerLanding() {
  return (
    <main className={styles.publicPage}>
      <header className={styles.publicHeader}>
        <Link className={styles.publicBrand} href="/" aria-label="Mealora home">
          <Image className={styles.publicBrandLogo} src="/mealora-logo.png" alt="Mealora" width={142} height={42} />
          <span>Mealora</span>
        </Link>
        <span className={styles.publicPartnerLabel}>Restaurant Partner</span>
        <nav aria-label="Restaurant Partner information" className={styles.publicNav}>
          <a href="#how-it-works">How it works</a>
          <a href="#requirements">Requirements</a>
          <a href="#support">Help & support</a>
          <Link href="/login?role=merchant&next=/partner">Partner sign in</Link>
        </nav>
        <Link className={styles.publicHeaderCta} href="/signup?role=merchant">
          Register your restaurant
        </Link>
      </header>

      <section className={styles.publicHero}>
        <div className={styles.publicHeroCopy}>
          <p className={styles.publicKicker}>A clearer way to join the marketplace</p>
          <h1>Bring your restaurant to more customers.</h1>
          <p className={styles.publicLead}>
            Register your restaurant or hotel, submit your business details, and track your
            application through the platform&apos;s review process.
          </p>
          <div className={styles.publicActions}>
            <Link className={styles.publicPrimary} href="/signup?role=merchant">
              Register your restaurant
            </Link>
            <Link className={styles.publicSecondary} href="/login?role=merchant&next=/partner">
              Already a partner? Sign in
            </Link>
          </div>
          <p className={styles.publicTrustNote}>
            Save your progress and return when you are ready.
          </p>
        </div>
        <div className={styles.publicHeroVisual}>
          <Image
            src="/auth-food-landscape-v2.png"
            alt="A prepared meal ready for delivery"
            fill
            sizes="(max-width: 900px) 100vw, 52vw"
            priority
          />
          <div className={styles.publicHeroCaption}>
            <span>Restaurant Partner workspace</span>
            <strong>From registration to review, in one place.</strong>
          </div>
        </div>
      </section>

      <section className={styles.publicSection} aria-labelledby="partner-capabilities-title">
        <div className={styles.publicSectionIntro}>
          <p className={styles.publicKicker}>Built around the work you already do</p>
          <h2 id="partner-capabilities-title">A practical workspace for your business.</h2>
        </div>
        <div className={styles.publicFeatureGrid}>
          {[
            [
              "Business profile",
              "Keep your restaurant details, locations, and customer-facing information current.",
            ],
            [
              "Menu control",
              "Maintain categories, prices, item availability, and the menu customers see after approval.",
            ],
            [
              "Order operations",
              "Receive and process restaurant orders when your account is approved for operations.",
            ],
            [
              "Application status",
              "See what is complete, what needs attention, and what happens next in review.",
            ],
          ].map(([title, body], index) => (
            <article className={styles.publicFeature} key={title}>
              <span>0{index + 1}</span>
              <h3>{title}</h3>
              <p>{body}</p>
            </article>
          ))}
        </div>
      </section>

      <section
        className={styles.publicSection}
        id="how-it-works"
        aria-labelledby="partner-steps-title"
      >
        <div className={styles.publicSectionIntro}>
          <p className={styles.publicKicker}>How registration works</p>
          <h2 id="partner-steps-title">A guided path from application to approval.</h2>
        </div>
        <ol className={styles.publicSteps}>
          <li>
            <span>01</span>
            <div>
              <h3>Register your business</h3>
              <p>Provide restaurant, legal, contact, and compliance information.</p>
            </div>
          </li>
          <li>
            <span>02</span>
            <div>
              <h3>Submit your application</h3>
              <p>Review the required details and submit your completed application.</p>
            </div>
          </li>
          <li>
            <span>03</span>
            <div>
              <h3>Complete platform review</h3>
              <p>
                The platform team reviews the submission. Operational tools become available
                according to the approval state.
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section
        className={`${styles.publicSection} ${styles.publicSplitSection}`}
        id="requirements"
        aria-labelledby="partner-requirements-title"
      >
        <div className={styles.publicSectionIntro}>
          <p className={styles.publicKicker}>Before you begin</p>
          <h2 id="partner-requirements-title">Have the essentials ready.</h2>
          <p>
            Requirements can vary by business type. The onboarding form will guide you through the
            fields that apply to your business.
          </p>
        </div>
        <ul className={styles.publicChecklist}>
          <li>PAN card</li>
          <li>FSSAI licence</li>
          <li>Bank account details</li>
          <li>GST number, if applicable</li>
          <li>Menu and profile food image</li>
        </ul>
      </section>

      <section className={styles.publicSection} id="support" aria-labelledby="partner-faq-title">
        <div className={styles.publicSectionIntro}>
          <p className={styles.publicKicker}>Help & support</p>
          <h2 id="partner-faq-title">Questions before you start?</h2>
        </div>
        <div className={styles.publicFaq}>
          <details>
            <summary>Can I save my application and continue later?</summary>
            <p>Yes. The onboarding flow saves your progress as you move through the sections.</p>
          </details>
          <details>
            <summary>What happens after submission?</summary>
            <p>
              Your application moves into the platform review workflow. The status shown in your
              Partner workspace is authoritative.
            </p>
          </details>
          <details>
            <summary>When do operational tools become available?</summary>
            <p>
              Operational features become available according to the restaurant&apos;s approval and
              publication state.
            </p>
          </details>
        </div>
      </section>

      <section className={styles.publicCta}>
        <div>
          <p className={styles.publicKicker}>Ready when you are</p>
          <h2>Ready to register your restaurant?</h2>
        </div>
        <div className={styles.publicActions}>
          <Link className={styles.publicPrimary} href="/signup?role=merchant">
            Start registration
          </Link>
          <Link className={styles.publicSecondary} href="/login?role=merchant&next=/partner">
            Partner sign in
          </Link>
        </div>
      </section>
    </main>
  );
}

function AccessState({
  title,
  body,
  action,
}: {
  title: string;
  body: string;
  action?: React.ReactNode;
}) {
  return (
    <main className={styles.gate}>
      <section className={styles.gateCard} aria-live="polite">
        <p className={styles.eyebrow}>Private Restaurant Partner platform</p>
        <h1>{title}</h1>
        <p>{body}</p>
        {action}
      </section>
    </main>
  );
}

function PartnerWorkspace({
  account,
  onRefresh,
  orderId,
  section,
}: {
  account: PartnerAccount;
  onRefresh: () => Promise<void>;
  orderId?: string;
  section: PartnerSection;
}) {
  const restaurant = account.restaurants[0] ?? null;
  const copy = pageCopy[section];
  return (
    <OperationsShell
      portal="partner"
      eyebrow={copy.eyebrow}
      title={copy.title}
      description={copy.description}
      modeLabel="LIVE / AUTHENTICATED"
      hideOnboarding={restaurant?.approvalStatus === "APPROVED"}
    >
      {!restaurant ? (
        <RestaurantRegistration onCreated={onRefresh} />
      ) : (
        <PartnerSectionContent
          key={`${restaurant.id}-${restaurant.updatedAt}`}
          onRefresh={onRefresh}
          orderId={orderId}
          restaurant={restaurant}
          section={section}
        />
      )}
    </OperationsShell>
  );
}

function RestaurantRegistration({ onCreated }: { onCreated: () => Promise<void> }) {
  const [message, setMessage] = useState<string | null>(null);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setMessage("Creating restaurant…");
    try {
      await partnerApiService.createRestaurant({
        businessType: data.get("businessType"),
        displayName: data.get("displayName"),
        slug: data.get("slug"),
        description: data.get("description"),
      });
      await onCreated();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Restaurant registration failed.");
    }
  }
  return (
    <section className={styles.panel}>
      <p className={styles.eyebrow}>01 / Restaurant registration</p>
      <h2>Create your authoritative restaurant record</h2>
      {message ? <p className={styles.notice}>{message}</p> : null}
      <form className={styles.form} onSubmit={submit}>
        <label>
          Business type
          <select name="businessType">
            <option>RESTAURANT</option>
            <option>HOTEL</option>
          </select>
        </label>
        <label>
          Public display name
          <input name="displayName" required maxLength={240} />
        </label>
        <label>
          Public slug
          <input
            name="slug"
            required
            pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
            placeholder="spice-garden"
          />
        </label>
        <label>
          Description
          <textarea name="description" maxLength={1000} />
        </label>
        <div className={styles.actions}>
          <button className={styles.primary} type="submit">
            Create restaurant
          </button>
        </div>
      </form>
    </section>
  );
}

function PartnerSectionContent({
  onRefresh,
  orderId,
  restaurant,
  section,
}: {
  onRefresh: () => Promise<void>;
  orderId?: string;
  restaurant: PartnerRestaurant;
  section: PartnerSection;
}) {
  switch (section) {
    case "dashboard":
      return <Dashboard restaurant={restaurant} />;
    case "profile":
    case "settings":
      return <ProfileEditor onRefresh={onRefresh} restaurant={restaurant} />;
    case "menu":
    case "catalog":
    case "categories":
    case "items":
      return <MenuManager restaurant={restaurant} section={section} />;
    case "locations":
      return (
        <>
          <LocationManager restaurant={restaurant} />
          <NearbyDeliveryPartners restaurantId={restaurant.id} />
        </>
      );
    case "service-zones":
      return <PartnerServiceZones restaurant={restaurant} onRefresh={onRefresh} />;
    case "delivery":
      return <NearbyDeliveryPartners restaurantId={restaurant.id} />;
    case "orders":
      return <PartnerOrders restaurant={restaurant} />;
    case "delivered-orders":
      return <PartnerOrders restaurant={restaurant} view="delivered" />;
    case "order-detail":
      return <PartnerOrderDetail orderId={orderId ?? ""} restaurant={restaurant} />;
    case "reviews":
      return <PartnerReviews restaurant={restaurant} />;
    case "offers":
      return <OffersManager restaurant={restaurant} />;
    case "staff":
      return <StaffManager restaurant={restaurant} />;
    case "sales":
      return <SalesManager restaurant={restaurant} />;
    case "earnings":
      return <EarningsManager restaurant={restaurant} />;
    case "documents":
      return <DocumentsManager restaurant={restaurant} />;
    case "compliance":
      return <ComplianceManager restaurant={restaurant} />;
    case "settings":
      return <SettingsManager restaurant={restaurant} />;
    default:
      return <Placeholder title="Boundary reserved" body={pageCopy[section].description} />;
  }
}

function PartnerOrders({ restaurant, view = "queue" }: { restaurant: PartnerRestaurant; view?: "queue" | "delivered" }) {
  const ordersQuery = usePartnerOrders();
  const [orderFilter, setOrderFilter] = useState<"QUEUE" | "ACTIVE" | PartnerOrder["status"]>(view === "delivered" ? "DELIVERED" : "QUEUE");
  const orders = ordersQuery.data ?? [];
  const sharedDemoOrder = useSharedDemoOrder(restaurant);
  const loading = ordersQuery.isLoading;
  const showingDemo = !loading && !orders.some((order) => order.id === demoPartnerOrder.id);
  const hasSharedDemoOrder =
    Boolean(sharedDemoOrder) &&
    !orders.some((order) => order.id === sharedDemoOrder?.id) &&
    sharedDemoOrder?.id !== demoPartnerOrder.id;
  const displayOrders = loading
    ? []
    : [
        ...(hasSharedDemoOrder && sharedDemoOrder ? [sharedDemoOrder] : []),
        ...(showingDemo ? [demoPartnerOrder] : []),
        ...orders,
      ];
  const filteredOrders = displayOrders.filter((order) => {
    if (view === "delivered") return order.status === "DELIVERED";
    if (orderFilter === "QUEUE") return ["PLACED", "ACCEPTED", "PREPARING", "READY_FOR_PICKUP", "ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY"].includes(order.status);
    if (orderFilter === "ACTIVE") return order.status !== "DELIVERED";
    return order.status === orderFilter;
  });
  const message = ordersQuery.error instanceof Error ? ordersQuery.error.message : "";
  return (
    <section className={`${styles.panelWide} ${styles.ordersPanel}`} aria-labelledby="partner-orders-title">
      <header className={styles.orderQueueHeader}>
        <div>
          <p className={styles.eyebrow}>Restaurant order queue</p>
          <h2 id="partner-orders-title">{loading ? "Loading orders…" : view === "delivered" ? "Delivered orders" : "Incoming orders"}</h2>
          <p className={styles.sectionHint}>{view === "delivered" ? "Completed orders are kept here so the live queue stays focused." : "Accept, prepare, and release customer orders from one clear workspace."}</p>
        </div>
        <div className={styles.orderHeaderActions}><span className={styles.orderCount}>{loading ? "—" : filteredOrders.length}</span>{view === "delivered" ? <Link className={styles.orderHistoryLink} href="/partner/orders">Back to queue</Link> : <Link className={styles.orderHistoryLink} href="/partner/orders/delivered">Delivered history</Link>}</div>
      </header>
      {message ? (
        <p className={styles.error} role="alert">
          {message}
        </p>
      ) : null}
      {showingDemo ? (
        <p className={styles.demoNotice} role="status">
          Preview order included for reference. Live orders from the partner service remain available below.
        </p>
      ) : null}
      {view === "delivered" ? <div className={styles.historyNotice}>Delivered orders are archived here and do not appear in the incoming queue.</div> : <div className={styles.orderFilterSelect}><div className={styles.orderFilterLabel}><FilterIcon aria-hidden="true" width={16} height={16} /><span>Filter orders</span></div><div className={styles.orderFilterControl}><select aria-label="Filter orders" value={orderFilter} onChange={(event) => setOrderFilter(event.target.value as typeof orderFilter)}><option value="QUEUE">Queue only</option><option value="ACTIVE">All active orders</option>{(["PLACED", "ACCEPTED", "PREPARING", "READY_FOR_PICKUP", "ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY", "REJECTED", "CANCELLED"] as const).map((status) => <option key={status} value={status}>{status.replaceAll("_", " ")} ({displayOrders.filter((order) => order.status === status).length})</option>)}</select></div></div>}
      <div className={styles.orderList}>
        {filteredOrders.map((order) => (
          <article className={styles.orderCard} key={order.id}>
            <div className={styles.orderIdentity}>
              <span className={styles.orderCardLabel}>Order</span>
              <strong>
                #{order.orderNumber.replace(/(^|-)DEMO-?/gi, "$1").replace(/--+/g, "-").replace(/^-|-$/g, "")}
              </strong>
              <small>{order.placedAtLabel}</small>
            </div>
            <div className={styles.orderSummary}>
              <span className={`${styles.status} ${order.status === "PLACED" || order.status === "ACCEPTED" || order.status === "PREPARING" || order.status === "READY_FOR_PICKUP" ? styles.statusLive : order.status === "REJECTED" || order.status === "CANCELLED" ? styles.statusError : styles.statusPending}`}>
                {order.status.replaceAll("_", " ")}
              </span>
              <strong>{formatCartMoney(order.totals.finalTotalMinor)}</strong>
              <small>
                {order.items.reduce((total, item) => total + item.quantity, 0)} {order.items.length === 1 ? "item" : "items"} · {order.items.map((item) => item.name).join(", ")}
              </small>
            </div>
            <Link className={styles.primary} href={`/partner/orders/${order.orderNumber}`}>
              Open order
            </Link>
          </article>
        ))}
        {!loading && filteredOrders.length === 0 ? <p className={styles.emptyState}>No orders match this filter.</p> : null}
      </div>
    </section>
  );
}

function PartnerReviews({ restaurant }: { restaurant: PartnerRestaurant }) {
  const reviewsQuery = usePartnerReviews();
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyOpen, setReplyOpen] = useState<string | null>(null);
  const [replyBusy, setReplyBusy] = useState<string | null>(null);
  const [replyMessage, setReplyMessage] = useState<Record<string, string>>({});
  const reviews = reviewsQuery.data ?? [];
  const isDemoRestaurant = restaurant.displayName === "MOB Drinks & Bites";
  // Demo partner sessions intentionally do not have a live review account. Keep
  // the preview usable without exposing the failed background request as an
  // alarming production error; live restaurants still see actionable errors.
  const error = !isDemoRestaurant && reviewsQuery.error instanceof Error ? reviewsQuery.error.message : "";

  const liveRestaurantReviews = reviews.filter(
    (review) => review.restaurantId === restaurant.id || review.restaurantName === restaurant.displayName || (restaurant.displayName === "MOB Drinks & Bites" && review.restaurantId === "demo-restaurant"),
  );
  const demoReview: DeliveryReview = {
    id: "demo-partner-review",
    orderNumber: "DEMO-1001",
    restaurantId: restaurant.id,
    restaurantName: restaurant.displayName,
    restaurantRating: 5,
    deliveryPartnerId: "demo-delivery-partner-2",
    deliveryPartnerName: "Mira Demo Rider",
    deliveryRating: 4,
    comment: "The meal was fresh, well packed, and arrived right on time.",
    createdAt: "2026-10-16T10:30:00.000Z",
  };
  const restaurantReviews = liveRestaurantReviews.some((review) => review.id === demoReview.id)
    ? liveRestaurantReviews
    : [demoReview, ...liveRestaurantReviews];
  const average = restaurantReviews.length
    ? (restaurantReviews.reduce((total, review) => total + review.restaurantRating, 0) / restaurantReviews.length).toFixed(1)
    : "—";
  const deliveryRatings = restaurantReviews.filter((review) => review.deliveryRating);
  const deliveryAverage = deliveryRatings.length
    ? (deliveryRatings.reduce((total, review) => total + (review.deliveryRating ?? 0), 0) / deliveryRatings.length).toFixed(1)
    : "—";

  const submitReply = async (review: DeliveryReview) => {
    const reply = (replyDrafts[review.id] ?? "").trim();
    if (!reply || review.id === "demo-partner-review") {
      setReplyMessage((current) => ({ ...current, [review.id]: review.id === "demo-partner-review" ? "Demo replies are preview-only. Sign in with a live restaurant account to reply." : "Write a reply before saving." }));
      return;
    }
    setReplyBusy(review.id);
    try {
      await reviewApiService.replyForPartner(review.id, reply);
      await reviewsQuery.refetch();
      setReplyOpen(null);
      setReplyMessage((current) => ({ ...current, [review.id]: "Reply published." }));
    } catch (error) {
      setReplyMessage((current) => ({ ...current, [review.id]: error instanceof Error ? error.message : "Reply could not be saved." }));
    } finally {
      setReplyBusy(null);
    }
  };

  return (
    <div className={styles.reviewsWorkspace}>
      <section className={styles.reviewHero} aria-labelledby="reviews-hero-title">
        <div><span className={styles.eyebrow}>CUSTOMER VOICE</span><h2 id="reviews-hero-title">Turn every review into a better experience.</h2><p>See what guests loved, respond with care, and keep your team close to the details that matter.</p></div>
        <div className={styles.reviewHeroMark}><span>★</span><strong>{average}</strong><small>restaurant score</small></div>
      </section>
      <section className={`${styles.metricsGrid} ${styles.reviewMetrics}`} aria-label="Review summary">
        <article className={styles.metricCard}><span className={styles.metricLabel}>Restaurant rating</span><strong>{average}<small> / 5</small></strong><span className={styles.metricDetail}>{restaurantReviews.length} customer reviews</span></article>
        <article className={styles.metricCard}><span className={styles.metricLabel}>Delivery rating</span><strong>{deliveryAverage}<small> / 5</small></strong><span className={styles.metricDetail}>{deliveryRatings.length} delivery reviews</span></article>
        <article className={styles.metricCard}><span className={styles.metricLabel}>Latest feedback</span><strong>{restaurantReviews[0] ? "New" : "—"}</strong><span className={styles.metricDetail}>Shared after completed orders</span></article>
      </section>
      <section className={`${styles.panelWide} ${styles.reviewsPanel}`} aria-labelledby="partner-reviews-title">
        <div className={styles.sectionHeadingRow}>
          <div><span className={styles.eyebrow}>CUSTOMER FEEDBACK</span><h2 id="partner-reviews-title">Restaurant and delivery reviews</h2></div>
          <span className={styles.sectionHint}>LIVE / SHARED</span>
        </div>
        <p className={styles.sectionHint}>Customers can rate the food experience and the delivery handoff separately after their order is completed.</p>
        {error ? <p className={styles.error} role="alert">{error}</p> : null}
        <div className={styles.reviewList}>
          {restaurantReviews.map((review) => (
            <article className={styles.reviewCard} key={review.id}>
              <div className={styles.reviewCardHead}><div><strong>{review.restaurantName}</strong>{review.id === demoReview.id ? <span className={styles.reviewDemoBadge}>DEMO PREVIEW</span> : null}</div><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString()}</time></div>
              <div className={styles.reviewRatings}><span>Restaurant <b>{"★".repeat(review.restaurantRating)}{"☆".repeat(5 - review.restaurantRating)}</b></span><span>Delivery {review.deliveryPartnerName ?? "Partner"} <b>{review.deliveryRating ? `${"★".repeat(review.deliveryRating)}${"☆".repeat(5 - review.deliveryRating)}` : "Not rated"}</b></span></div>
              <p>{review.comment || "No written feedback."}</p>
              {review.partnerReply ? <div className={styles.reviewReply}><strong>Your reply</strong><p>{review.partnerReply}</p><time>{review.partnerReplyAt ? new Date(review.partnerReplyAt).toLocaleDateString() : ""}</time></div> : null}
              {!review.partnerReply ? <button className={styles.reviewReplyButton} type="button" onClick={() => { setReplyOpen(replyOpen === review.id ? null : review.id); setReplyDrafts((current) => ({ ...current, [review.id]: current[review.id] ?? "" })); }}>{replyOpen === review.id ? "Close reply" : "Reply to review"}</button> : null}
              {replyOpen === review.id ? <div className={styles.reviewReplyComposer}><textarea aria-label={`Reply to ${review.restaurantName} review`} maxLength={500} placeholder="Thank the customer or address their feedback…" value={replyDrafts[review.id] ?? ""} onChange={(event) => setReplyDrafts((current) => ({ ...current, [review.id]: event.target.value }))} /><div><span>{(replyDrafts[review.id] ?? "").length}/500</span><button className={styles.primary} type="button" disabled={replyBusy === review.id} onClick={() => void submitReply(review)}>{replyBusy === review.id ? "Publishing…" : "Publish reply"}</button></div></div> : null}
              {replyMessage[review.id] ? <p className={styles.reviewReplyMessage} role="status">{replyMessage[review.id]}</p> : null}
            </article>
          ))}
          {!restaurantReviews.length ? <p className={styles.sectionHint}>No reviews yet. Completed-order feedback will appear here.</p> : null}
        </div>
      </section>
    </div>
  );
}

function PartnerOrderDetail({ orderId, restaurant }: { orderId: string; restaurant: PartnerRestaurant }) {
  const orderQuery = usePartnerOrder(orderId);
  const sharedDemoOrder = useSharedDemoOrder(restaurant);
  const localDemoOrder = sharedDemoOrder?.orderNumber === orderId ? sharedDemoOrder : null;
  const isDemoOrder = orderId === demoPartnerOrder.orderNumber || Boolean(localDemoOrder);
  const order = orderQuery.data ?? (orderId === demoPartnerOrder.orderNumber ? demoPartnerOrder : localDemoOrder);
  const transitionMutation = useTransitionPartnerOrder(order?.orderNumber ?? "");
  const assignMutation = useAssignDeliveryPartner(order?.orderNumber ?? "");
  const loading = orderQuery.isLoading && !isDemoOrder;
  const busy = transitionMutation.isPending;
  const [message, setMessage] = useState("");
  const [customerRating, setCustomerRating] = useState(0);
  const [customerReviewComment, setCustomerReviewComment] = useState("");
  const [customerReviewMessage, setCustomerReviewMessage] = useState("");
  const [customerReviewBusy, setCustomerReviewBusy] = useState(false);
  const [customerProfile, setCustomerProfile] = useState<CustomerProfileSummary | null>(null);
  const [customerProfileMessage, setCustomerProfileMessage] = useState("");
  useEffect(() => {
    if (!order) return;
    if (isDemoOrder) {
      setCustomerProfile({ id: "demo-customer", displayName: "Demo Customer", status: "ACTIVE", memberSince: "2026-01-10T00:00:00.000Z", reviewCount: 2, averageRating: 4.5, reviews: [{ rating: 5, comment: "Friendly and clear delivery instructions.", authorRole: "MERCHANT", createdAt: "2026-10-14T00:00:00.000Z" }, { rating: 4, comment: "Easy handoff.", authorRole: "DELIVERY_PARTNER", createdAt: "2026-10-12T00:00:00.000Z" }] });
      return;
    }
    void partnerApiService.customerProfile(order.orderNumber).then(setCustomerProfile).catch((error) => setCustomerProfileMessage(error instanceof Error ? error.message : "Customer details unavailable."));
  }, [order?.orderNumber, isDemoOrder]);
  useEffect(() => {
    if (!order || order.status !== "DELIVERED" || isDemoOrder) return;
    partnerApiService.customerReview(order.orderNumber).then((review) => {
      if (review) { setCustomerRating(review.rating); setCustomerReviewComment(review.comment ?? ""); setCustomerReviewMessage("Customer review already submitted."); }
    }).catch(() => undefined);
  }, [order?.orderNumber, order?.status, isDemoOrder]);

  async function transition(action: "accept" | "reject" | "start-preparing" | "mark-ready") {
    if (!order) return;
    if (isDemoOrder) {
      const statusByAction = {
        accept: "ACCEPTED",
        reject: "REJECTED",
        "start-preparing": "PREPARING",
        "mark-ready": "READY_FOR_PICKUP",
      } as const;
      const updated = updateDemoGuestOrderStatus(order.orderNumber, statusByAction[action]);
      setMessage(
        updated
          ? `Demo order updated: ${updated.status.replaceAll("_", " ")}.`
          : "The demo order is no longer available.",
      );
      return;
    }
    setMessage("");
    try {
      const updated = await transitionMutation.mutateAsync(action);
      setMessage(`Order status updated: ${updated.status.replaceAll("_", " ")}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The order could not be updated.");
    }
  }

  if (loading) return <Placeholder title="Loading order…" body="Reading the restaurant queue." />;
  if (!order)
    return <Placeholder title="Order unavailable" body={message || (orderQuery.error instanceof Error ? orderQuery.error.message : "This order was not found.")} />;
  return (
    <div className={styles.grid}>
      <section className={styles.panelWide} aria-labelledby="partner-order-title">
        <Link href="/partner/orders">← Order queue</Link>
        <p className={styles.eyebrow}>Placed {order.placedAtLabel}</p>
        <h2 id="partner-order-title">Order #{order.orderNumber}</h2>
        <p aria-live="polite" className={styles.notice}>
          {message || `Current status: ${order.status}`}
        </p>
        {isDemoOrder && order.demoDelivery ? (
          <p className={styles.notice}>
            Delivery partner: <strong>{order.demoDelivery.displayName}</strong> · {order.demoDelivery.status.replaceAll("_", " ")}
          </p>
        ) : null}
        {customerProfile ? <section className={styles.panel} aria-labelledby="customer-profile-title"><p className={styles.eyebrow}>CUSTOMER PROFILE</p><h3 id="customer-profile-title">{customerProfile.displayName}</h3><p className={styles.notice}>Account {customerProfile.status.toLowerCase()} · {customerProfile.reviewCount} partner reviews{customerProfile.averageRating ? ` · ${customerProfile.averageRating}/5 average` : ""}</p>{customerProfile.reviews.length ? <div className={styles.reviewList}>{customerProfile.reviews.slice(0, 3).map((review, index) => <p key={`${review.createdAt}-${index}`}><strong>{review.rating}/5</strong> · {review.comment || "No written feedback."} <small>({review.authorRole.replaceAll("_", " ")})</small></p>)}</div> : <p className={styles.sectionHint}>No partner feedback recorded yet.</p>}</section> : customerProfileMessage ? <p className={styles.notice}>{customerProfileMessage}</p> : null}
        {order.status === "DELIVERED" ? <section className={styles.panel} aria-labelledby="customer-review-title"><p className={styles.eyebrow}>CUSTOMER FEEDBACK</p><h3 id="customer-review-title">Rate this customer</h3><div className="confirmation-review__stars">{[1, 2, 3, 4, 5].map((value) => <button aria-label={`${value} star${value === 1 ? "" : "s"}`} className={value <= customerRating ? "is-selected" : ""} key={value} onClick={() => setCustomerRating(value)} type="button">★</button>)}</div><textarea aria-label="Customer review comment" onChange={(event) => setCustomerReviewComment(event.target.value)} placeholder="Optional note about the customer" value={customerReviewComment} /><button className={styles.primary} disabled={!customerRating || customerReviewBusy || Boolean(customerReviewMessage)} onClick={async () => { setCustomerReviewBusy(true); try { await partnerApiService.submitCustomerReview(order.orderNumber, { rating: customerRating, comment: customerReviewComment.trim() || null }); setCustomerReviewMessage("Customer review submitted."); } catch (error) { setCustomerReviewMessage(error instanceof Error ? error.message : "Review could not be saved."); } finally { setCustomerReviewBusy(false); } }}>{customerReviewBusy ? "Saving…" : "Submit customer review"}</button>{customerReviewMessage ? <p className={styles.notice} role="status">{customerReviewMessage}</p> : null}</section> : null}
        <fieldset className={styles.actions}>
          <legend className="sr-only">Order actions</legend>
          {order.status === "PLACED" ? (
            <>
              <button
                className={styles.primary}
                disabled={busy || (order.paymentMethod !== "COD" && order.paymentState !== "PAID")}
                onClick={() => void transition("accept")}
                type="button"
              >
                {busy ? "Updating…" : "Accept"}
              </button>
              <button
                className={styles.secondary}
                disabled={busy}
                onClick={() => void transition("reject")}
                type="button"
              >
                Reject
              </button>
            </>
          ) : null}
          {order.status === "ACCEPTED" ? (
            <button
              className={styles.primary}
              disabled={busy}
              onClick={() => void transition("start-preparing")}
              type="button"
            >
              {busy ? "Updating…" : "Start preparing"}
            </button>
          ) : null}
          {order.status === "PREPARING" ? (
            <button
              className={styles.primary}
              disabled={busy}
              onClick={() => void transition("mark-ready")}
              type="button"
            >
              {busy ? "Updating…" : "Mark ready"}
            </button>
          ) : null}
        </fieldset>
        {order.status === "PLACED" &&
        order.paymentMethod !== "COD" &&
        order.paymentState !== "PAID" ? (
          <p className={styles.notice}>Online payment must be confirmed before acceptance.</p>
        ) : null}
        {!isDemoOrder ? <MerchantDeliveryTracking orderId={order.orderNumber} /> : null}
        {(["READY_FOR_PICKUP", "ASSIGNED", "ARRIVED_AT_RESTAURANT"] as const).includes(order.status as "READY_FOR_PICKUP" | "ASSIGNED" | "ARRIVED_AT_RESTAURANT") ? (
          <NearbyDeliveryPartners
            restaurantId={order.merchant.id}
            orderReference={order.orderNumber}
            onAssign={async (deliveryPartnerId) => {
              if (isDemoOrder) {
                const partnerName = {
                  "demo-delivery-partner-1": "Aarav Demo Rider",
                  "demo-delivery-partner-2": "Mira Demo Rider",
                  "demo-delivery-partner-3": "Kabir Demo Rider",
                }[deliveryPartnerId] ?? "Demo delivery partner";
                const updated = assignDemoGuestOrder(order.orderNumber, {
                  deliveryPartnerId,
                  displayName: partnerName,
                });
                setMessage(
                  updated
                    ? `${partnerName} assigned. The delivery dashboard and customer tracking are updated.`
                    : "The demo order is no longer available.",
                );
                return;
              }
              await assignMutation.mutateAsync(deliveryPartnerId);
              setMessage(`Delivery partner ${deliveryPartnerId} assigned successfully.`);
            }}
          />
        ) : null}
      </section>
      <section className={styles.panel} aria-labelledby="partner-order-items">
        <p className={styles.eyebrow}>Fulfillment</p>
        <h2 id="partner-order-items">Items</h2>
        <div className={styles.list}>
          {order.items.map((item) => (
            <div className={styles.orderLine} key={item.id}>
              <div>
                <strong>
                  {item.quantity} × {item.name}
                </strong>
                <small>
                  {item.selectedCustomizations.map((option) => option.optionName).join(" · ") ||
                    "Standard preparation"}
                </small>
              </div>
              <strong>{formatCartMoney(item.lineTotalMinor)}</strong>
            </div>
          ))}
        </div>
      </section>
      <section className={styles.panel} aria-labelledby="partner-order-delivery">
        <p className={styles.eyebrow}>Customer-safe fulfillment details</p>
        <h2 id="partner-order-delivery">Delivery address</h2>
        <p>
          <strong>{order.deliveryAddress.recipientName}</strong>
          <br />
          {order.deliveryAddress.addressLine1}, {order.deliveryAddress.addressLine2}
          <br />
          {order.deliveryAddress.city}, {order.deliveryAddress.state}{" "}
          {order.deliveryAddress.postalCode}
        </p>
        <p>Contact: {order.deliveryAddress.phone}</p>
        <p>Instructions: {order.deliveryInstructions}</p>
        <dl className={styles.orderTotals}>
          <div>
            <dt>Subtotal</dt>
            <dd>{formatCartMoney(order.totals.subtotalMinor)}</dd>
          </div>
          <div>
            <dt>Total</dt>
            <dd>{formatCartMoney(order.totals.finalTotalMinor)}</dd>
          </div>
          <div>
            <dt>Payment</dt>
            <dd>
              {order.paymentMethod.replaceAll("_", " ")} · {order.paymentState.replaceAll("_", " ")}
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}

function PartnerServiceZones({ restaurant, onRefresh }: { restaurant: PartnerRestaurant; onRefresh: () => Promise<void> }) {
  const { data: zones = [], isLoading: loading, error: zonesError, refetch } = usePartnerServiceZones();
  const saveDeliveryRadius = useSavePartnerDeliveryRadius(restaurant.id);
  const [selectedZoneId, setSelectedZoneId] = useState<string | undefined>();
  const [deliveryRadiusKm, setDeliveryRadiusKm] = useState(restaurant.deliveryRadiusKm ?? 12);
  useEffect(() => {
    setSelectedZoneId((current) => current && zones.some((zone) => zone.id === current) ? current : zones[0]?.id);
  }, [zones]);

  useEffect(() => {
    setDeliveryRadiusKm(restaurant.deliveryRadiusKm ?? 12);
  }, [restaurant.deliveryRadiusKm]);

  async function saveRadius() {
    try {
      await saveDeliveryRadius.mutateAsync(deliveryRadiusKm);
      await onRefresh();
    } catch {
      // The mutation error is rendered below and remains available for retry.
    }
  }

  return (
    <>
      <section className={styles.pageIntro} aria-labelledby="partner-service-zones-title">
        <div>
          <p className={styles.eyebrow}>Geofencing</p>
          <h1 id="partner-service-zones-title">Service zones</h1>
          <p className={styles.pageDescription}>
            See the active delivery coverage areas configured for the platform. These zones help set customer expectations for where your restaurant can deliver.
          </p>
        </div>
        <button className={styles.secondary} type="button" onClick={() => void refetch()} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh zones"}
        </button>
      </section>
      {zonesError || saveDeliveryRadius.error ? <p className={styles.error} role="alert">{(zonesError ?? saveDeliveryRadius.error)?.message ?? "Unable to update service zones."}</p> : null}
      {saveDeliveryRadius.isSuccess ? <p className={styles.notice} role="status">Delivery radius saved. Customers can order only within this distance when locations are available.</p> : null}
      <section className={styles.panel} aria-labelledby="delivery-radius-title">
        <header>
          <span className={styles.eyebrow}>RESTAURANT DELIVERY SETTINGS</span>
          <h2 id="delivery-radius-title">Choose your delivery radius</h2>
          <p className={styles.notice}>Set how far customers can order from your restaurant or hotel. This setting is saved to your business and applies to checkout when delivery coordinates are available.</p>
        </header>
        <div className={styles.radiusSetting}>
          <label className={styles.formField}>
            <span>Maximum delivery distance (km)</span>
            <input className={styles.formInput} type="number" min={1} max={100} value={deliveryRadiusKm} onChange={(event) => setDeliveryRadiusKm(Math.max(1, Math.min(100, Number(event.target.value) || 1)))} />
            <small>Customers farther than {deliveryRadiusKm} km will not be able to place a delivery order when both locations are known.</small>
          </label>
          <button className={styles.primary} type="button" disabled={saveDeliveryRadius.isPending} onClick={() => void saveRadius()}>
            {saveDeliveryRadius.isPending ? "Saving…" : "Save delivery radius"}
          </button>
        </div>
      </section>
      <section className={`${styles.panel} ${styles.serviceZonesPanel}`} aria-labelledby="active-zones-title">
        <header>
          <span className={styles.eyebrow}>ACTIVE COVERAGE</span>
          <h2 id="active-zones-title">{loading ? "Loading zones…" : `${zones.length} active ${zones.length === 1 ? "zone" : "zones"}`}</h2>
        </header>
        {zones.length ? (
          <div className={styles.serviceZonesLayout}>
            <div className={styles.serviceZonesMap}>
              <ServiceZoneMap
                zones={zones}
                selectedZoneId={selectedZoneId}
                onZoneSelect={setSelectedZoneId}
                height={420}
                label="Active service zones coverage map"
              />
            </div>
            <div className={styles.serviceZonesList} aria-label="Active service zones">
              {zones.map((zone) => (
                <button
                  className={`${styles.serviceZoneCard} ${selectedZoneId === zone.id ? styles.serviceZoneCardSelected : ""}`}
                  key={zone.id}
                  type="button"
                  onClick={() => setSelectedZoneId(zone.id)}
                >
                  <span className={styles.serviceZoneCardBody}>
                    <strong>{zone.name}</strong>
                    <small>{zone.city}</small>
                    <small>Geofencing radius: {zone.radiusKm} km</small>
                    {zone.coordinate ? <small><LocationIcon /> {zone.coordinate.latitude.toFixed(4)}, {zone.coordinate.longitude.toFixed(4)}</small> : null}
                  </span>
                  <span className={`${styles.status} ${styles.statusLive}`}>ACTIVE</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className={styles.emptyState}>
            <h3>{loading ? "Checking coverage" : "No active service zones"}</h3>
            <p>{loading ? "Loading the latest platform coverage." : "Your restaurant will appear in customer discovery when a coverage zone is enabled."}</p>
          </div>
        )}
      </section>
    </>
  );
}

function LocationManager({ restaurant }: { restaurant: PartnerRestaurant }) {
  const [locations, setLocations] = useState<PartnerLocation[]>([]);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    try {
      setLocations(await partnerApiService.locations(restaurant.id));
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Locations could not be loaded.");
    }
  }, [restaurant.id]);
  useEffect(() => {
    void load();
  }, [load]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await partnerApiService.createLocation(restaurant.id, {
        label: data.get("label"),
        addressLine1: data.get("addressLine1"),
        addressLine2: data.get("addressLine2"),
        locality: data.get("locality"),
        city: data.get("city"),
        region: data.get("region"),
        postalCode: data.get("postalCode"),
        countryCode: data.get("countryCode"),
        latitude: data.get("latitude") || null,
        longitude: data.get("longitude") || null,
        placeId: data.get("placeId"),
        isPrimary: data.get("isPrimary") === "on",
      });
      form.reset();
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Location could not be created.");
    }
  }

  return (
    <>
      {/* Page Introduction */}
      <section className={styles.pageIntro} aria-labelledby="locations-title">
        <div>
          <p className={styles.eyebrow}>Locations</p>
          <h1 id="locations-title">Manage Service Locations</h1>
          <p className={styles.pageDescription}>
            Add and manage your restaurant's service locations and delivery addresses.
          </p>
        </div>
      </section>

      {message && (
        <section className={styles.statusNotice}>
          <p className={message.startsWith("Location could") ? styles.error : styles.notice} role={message.startsWith("Location could") ? "alert" : "status"}>
            {message}
          </p>
        </section>
      )}

      {/* Add Location Form */}
      <section className={styles.panel} aria-labelledby="add-location-title">
        <header>
          <span className={styles.eyebrow}>ADD LOCATION</span>
          <h2 id="add-location-title">Add Service Location</h2>
          <p className={styles.notice}>
            Enter the address details for a new service location or delivery kitchen.
          </p>
        </header>
        <form className={`${styles.form} ${styles.locationForm}`} onSubmit={submit}>
          {message && (
            <p className={message.startsWith("Location could") ? styles.error : styles.notice} role={message.startsWith("Location could") ? "alert" : "status"}>
              {message}
            </p>
          )}

          {/* Location Identity */}
          <div className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Location Identity</h3>
            <label className={styles.formField}>
              <span>Location Label</span>
              <input
                className={styles.formInput}
                name="label"
                placeholder="Main kitchen"
              />
            </label>
            <label className={styles.formField}>
              <span>Primary Location</span>
              <label className={styles.checkboxLabel}>
                <input name="isPrimary" type="checkbox" />
                <span>Set as primary location</span>
              </label>
            </label>
          </div>

          {/* Address Details */}
          <div className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Address Details</h3>
            <label className={styles.formField}>
              <span>Address Line 1</span>
              <input
                className={styles.formInput}
                name="addressLine1"
                required
                placeholder="123 Main Street"
              />
            </label>
            <label className={styles.formField}>
              <span>Address Line 2</span>
              <input
                className={styles.formInput}
                name="addressLine2"
                placeholder="Apartment, suite, floor"
              />
            </label>
            <label className={styles.formField}>
              <span>Locality</span>
              <input
                className={styles.formInput}
                name="locality"
                placeholder="Neighborhood or area"
              />
            </label>
            <label className={styles.formField}>
              <span>City</span>
              <input
                className={styles.formInput}
                name="city"
                required
                placeholder="Mumbai"
              />
            </label>
            <label className={styles.formField}>
              <span>Region / State</span>
              <input
                className={styles.formInput}
                name="region"
                required
                placeholder="Maharashtra"
              />
            </label>
            <label className={styles.formField}>
              <span>Postal Code</span>
              <input
                className={styles.formInput}
                name="postalCode"
                required
                placeholder="400001"
              />
            </label>
            <label className={styles.formField}>
              <span>Country Code</span>
              <input
                className={styles.formInput}
                defaultValue="IN"
                maxLength={2}
                name="countryCode"
                required
              />
            </label>
          </div>

          {/* Coordinates & External Reference */}
          <div className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Coordinates & External Reference</h3>
            <label className={styles.formField}>
              <span>Latitude</span>
              <input
                className={styles.formInput}
                name="latitude"
                step="any"
                type="number"
                placeholder="19.0760"
              />
            </label>
            <label className={styles.formField}>
              <span>Longitude</span>
              <input
                className={styles.formInput}
                name="longitude"
                step="any"
                type="number"
                placeholder="72.8777"
              />
            </label>
            <label className={styles.formField}>
              <span>Provider Place ID</span>
              <input
                className={styles.formInput}
                name="placeId"
                placeholder="ChIJ..."
              />
            </label>
          </div>

          <div className={styles.formActions}>
            <button className={styles.primary} type="submit">
              Save Location
            </button>
          </div>
        </form>
      </section>

      {/* Saved Locations */}
      <section className={styles.panel} aria-labelledby="saved-locations-title">
        <header>
          <span className={styles.eyebrow}>RESTAURANT LOCATIONS</span>
          <h2 id="saved-locations-title">{locations.length} Saved</h2>
        </header>
        <div className={styles.list}>
          {locations.length ? (
            locations.map((location) => (
              <div className={styles.locationRow} key={location.id}>
                <div className={styles.locationInfo}>
                  <strong>{location.label || location.city}</strong>
                  <small>
                    {location.addressLine1}, {location.city}, {location.region},{" "}
                    {location.countryCode}
                  </small>
                  {location.addressLine2 && (
                    <small>{location.addressLine2}</small>
                  )}
                  {location.locality && (
                    <small>{location.locality}</small>
                  )}
                  {location.latitude && location.longitude && (
                    <small>
                      <LocationIcon /> {location.latitude}, {location.longitude}
                    </small>
                  )}
                  {location.placeId && (
                    <small>Place ID: {location.placeId}</small>
                  )}
                </div>
                <span className={`${styles.status} ${location.isPrimary ? styles.statusLive : styles.statusNeutral}`}>
                  {location.isPrimary ? "PRIMARY" : "LOCATION"}
                </span>
              </div>
            ))
          ) : (
            <div className={styles.emptyState}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
              <h3>No locations saved</h3>
              <p>Add your first service location to get started.</p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

function Dashboard({ restaurant }: { restaurant: PartnerRestaurant }) {
  const isApproved = restaurant.approvalStatus === "APPROVED";
  const isPublished = restaurant.publicationStatus === "PUBLISHED";
  const isOpen = restaurant.operationalStatus === "OPEN";
  const ordersQuery = usePartnerOrders();
  const reviewsQuery = usePartnerReviews();
  const sharedDemoOrder = useSharedDemoOrder(restaurant);
  const apiDeliveredOrders = (ordersQuery.data ?? []).filter((order) => order.status === "DELIVERED");
  const sharedDeliveredOrder = sharedDemoOrder?.status === "DELIVERED" ? sharedDemoOrder : null;
  const deliveredOrders = [
    ...apiDeliveredOrders,
    ...(sharedDeliveredOrder && !apiDeliveredOrders.some((order) => order.id === sharedDeliveredOrder.id)
      ? [sharedDeliveredOrder]
      : []),
  ];
  const salesOrders = deliveredOrders.length ? deliveredOrders : [demoPartnerOrder];
  const totalSalesMinor = salesOrders.reduce((total, order) => total + order.totals.finalTotalMinor, 0);
  const totalFeesMinor = salesOrders.reduce((total, order) => total + order.totals.platformFeeMinor, 0);
  const earnedMinor = Math.max(0, totalSalesMinor - totalFeesMinor);
  const restaurantReviews = (reviewsQuery.data ?? []).filter(
    (review) => review.restaurantId === restaurant.id || review.restaurantName === restaurant.displayName || (restaurant.displayName === "MOB Drinks & Bites" && review.restaurantId === "demo-restaurant"),
  );
  const rating = restaurantReviews.length
    ? (restaurantReviews.reduce((total, review) => total + review.restaurantRating, 0) / restaurantReviews.length).toFixed(1)
    : "4.8";
  const ratingDetail = restaurantReviews.length ? `${restaurantReviews.length} customer reviews` : "Demo rating · 38 reviews";

  return (
    <>
      {/* Page Introduction */}
      <section className={styles.pageIntro} aria-labelledby="page-title">
        <div>
          <p className={styles.eyebrow}>Restaurant Partner</p>
          <h1 id="page-title">Restaurant Overview</h1>
          <p className={styles.pageDescription}>
            Monitor your restaurant's operational status, catalog readiness, and next actions.
          </p>
        </div>
        {isApproved && (
          <div className={styles.pageActions}>
            <Link className={styles.primary} href="/partner/orders">
              View Order Queue
            </Link>
            <Link className={styles.secondary} href="/partner/menu/items">
              Manage Menu
            </Link>
          </div>
        )}
      </section>

      {/* Operational Status Cards */}
      <section className={`${styles.statusGrid} ${isApproved ? styles.statusGridCompact : ""}`} aria-labelledby="status-title">
        <h2 id="status-title" className={styles.visuallyHidden}>Operational Status</h2>
        {!isApproved ? <article className={`${styles.statusCard} ${styles.statusCardPending}`}>
          <header>
            <span className={styles.statusIcon} aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </span>
            <div>
              <span className={styles.statusLabel}>Application Status</span>
              <strong className={`${styles.statusValue} ${restaurant.approvalStatus === "REJECTED" || restaurant.approvalStatus === "SUSPENDED" ? styles.statusError : styles.statusPending}`}>
                {restaurant.approvalStatus}
              </strong>
            </div>
          </header>
          <p className={styles.statusDetail}>Admin-controlled gate</p>
          <footer>
            <Link className={styles.statusAction} href="/partner/compliance">
              Review Compliance
            </Link>
          </footer>
        </article> : null}

        <article className={`${styles.statusCard} ${isOpen ? styles.statusCardLive : ""}`}>
          <header>
            <span className={styles.statusIcon} aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
            </span>
            <div>
              <span className={styles.statusLabel}>Restaurant Status</span>
              <strong className={`${styles.statusValue} ${isOpen ? styles.statusLive : styles.statusPending}`}>
                {restaurant.operationalStatus}
              </strong>
            </div>
          </header>
          <p className={styles.statusDetail}>{isOpen ? "Accepting orders" : "Not accepting orders"}</p>
          <footer>
            <Link className={styles.statusAction} href="/partner/profile">
              {isOpen ? "Close Restaurant" : "Open Restaurant"}
            </Link>
          </footer>
        </article>

        <article className={`${styles.statusCard} ${isPublished ? styles.statusCardLive : ""}`}>
          <header>
            <span className={styles.statusIcon} aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.93M16 8V5a2 2 0 0 0-2-2h-4M12 18v6" />
              </svg>
            </span>
            <div>
              <span className={styles.statusLabel}>Publication Status</span>
              <strong className={`${styles.statusValue} ${isPublished ? styles.statusLive : styles.statusPending}`}>
                {restaurant.publicationStatus}
              </strong>
            </div>
          </header>
          <p className={styles.statusDetail}>{isPublished ? "Visible to customers" : "Hidden from customers"}</p>
          <footer>
            <Link className={styles.statusAction} href="/partner/profile">
              {isPublished ? "Unpublish" : "Publish"}
            </Link>
          </footer>
        </article>

        <article className={styles.statusCard}>
          <header>
            <span className={styles.statusIcon} aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
                <polyline points="10 9 9 9 8 9" />
              </svg>
            </span>
            <div>
              <span className={styles.statusLabel}>Order Queue</span>
              <strong className={styles.statusValue} style={{ color: "var(--partner-text)" }}>1</strong>
            </div>
          </header>
          <p className={styles.statusDetail}>1 demo order awaiting action</p>
          <footer>
            <Link className={styles.statusAction} href="/partner/orders">
              View Order Queue
            </Link>
          </footer>
        </article>
      </section>

      {/* Restaurant performance snapshot */}
      <section className={styles.metricsGrid} aria-labelledby="performance-title">
        <h2 id="performance-title" className={styles.visuallyHidden}>Restaurant Performance</h2>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Total Sales</span>
          <strong className={styles.metricValue}>{formatCartMoney(totalSalesMinor)}</strong>
          <small className={styles.metricDetail}>{deliveredOrders.length ? `${deliveredOrders.length} delivered orders` : "Demo sales preview"}</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Earned</span>
          <strong className={styles.metricValue}>{formatCartMoney(earnedMinor)}</strong>
          <small className={styles.metricDetail}>After platform fees</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Restaurant Rating</span>
          <strong className={styles.metricValue}>{rating}<small> / 5</small></strong>
          <small className={styles.metricDetail}>{ratingDetail}</small>
        </article>
      </section>

      {/* Operational Metrics */}
      <section className={styles.metricsGrid} aria-labelledby="metrics-title">
        <h2 id="metrics-title" className={styles.visuallyHidden}>Operational Metrics</h2>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Orders Today</span>
          <strong className={styles.metricValue}>1</strong>
          <small className={styles.metricDetail}>Demo order received today</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Orders Awaiting Action</span>
          <strong className={styles.metricValue}>1</strong>
          <small className={styles.metricDetail}>Ready to accept</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Published Items</span>
          <strong className={styles.metricValue}>3</strong>
          <small className={styles.metricDetail}>Available on the menu</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Unavailable Items</span>
          <strong className={styles.metricValue}>0</strong>
          <small className={styles.metricDetail}>No demo items need attention</small>
        </article>
      </section>

      {/* Menu Health & Compliance */}
      <section className={styles.contentGrid} aria-labelledby="content-title">
        <h2 id="content-title" className={styles.visuallyHidden}>Menu Health & Compliance</h2>

        {/* Menu Health */}
        <section className={styles.panel} aria-labelledby="menu-health-title">
          <header>
            <span className={styles.eyebrow}>MENU HEALTH</span>
            <h2 id="menu-health-title">Catalog Readiness</h2>
          </header>
          <p className={styles.notice}>
            Demo menu is connected: 3 published items, 0 drafts, and 0 unavailable items.
          </p>
          <div className={styles.quickActions}>
            <Link className={styles.secondary} href="/partner/menu">
              View Menu
            </Link>
            <Link className={styles.secondary} href="/partner/menu/items">
              Manage Items
            </Link>
          </div>
        </section>

        {/* Compliance & Approval */}
        <section className={styles.panel} aria-labelledby="compliance-title">
          <header>
            <span className={styles.eyebrow}>COMPLIANCE</span>
            <h2 id="compliance-title">
              {restaurant.approvalStatus === "SUBMITTED"
                ? "Under Review"
                : restaurant.approvalStatus === "APPROVED"
                ? "Approved"
                : restaurant.approvalStatus === "REJECTED"
                ? "Rejected - Action Required"
                : "Draft - Complete Onboarding"}
            </h2>
          </header>
          <p>
            {restaurant.approvalStatus === "APPROVED"
              ? "Your restaurant is approved for operations. Demo compliance checks are complete; manage documents below."
              : restaurant.approvalStatus === "SUBMITTED"
              ? "Platform Admin is reviewing your application. You will be notified of the outcome."
              : restaurant.approvalStatus === "REJECTED"
              ? "Your application was rejected. Review the feedback and resubmit."
              : "Complete the onboarding form to submit your restaurant for review."}
          </p>
          <div className={styles.quickActions}>
            <Link className={styles.secondary} href="/partner/compliance">
              Review Compliance
            </Link>
            <Link className={styles.secondary} href="/partner/documents">
              Documents
            </Link>
          </div>
        </section>
      </section>

      {/* Quick Actions Grid */}
      {isApproved && (
        <section className={styles.panelWide} aria-labelledby="actions-title">
          <header>
            <span className={styles.eyebrow}>QUICK ACTIONS</span>
            <h2 id="actions-title">Common Operations</h2>
          </header>
          <div className={styles.actionGrid}>
            <Link className={styles.actionCard} href="/partner/orders">
              <span className={styles.actionIcon} aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                  <polyline points="10 9 9 9 8 9" />
                </svg>
              </span>
              <div>
                <strong>Order Queue</strong>
                <small>Accept, prepare, and release orders</small>
              </div>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className={styles.actionCard} href="/partner/menu/items">
              <span className={styles.actionIcon} aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </span>
              <div>
                <strong>Menu Items</strong>
                <small>Create, edit, publish, toggle availability</small>
              </div>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className={styles.actionCard} href="/partner/profile">
              <span className={styles.actionIcon} aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5a2.121 2.121 0 0 1 0-3L11.5 1.5" />
                </svg>
              </span>
              <div>
                <strong>Restaurant Profile</strong>
                <small>Update info, hours, fees, status</small>
              </div>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className={styles.actionCard} href="/partner/offers">
              <span className={styles.actionIcon} aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2L2 7l10 5 10-5-10-5z" />
                  <path d="M2 17l10 5 10-5" />
                  <path d="M2 12l10 5 10-5" />
                </svg>
              </span>
              <div>
                <strong>Offers</strong>
                <small>Create promotions and discounts</small>
              </div>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className={styles.actionCard} href="/partner/staff">
              <span className={styles.actionIcon} aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              </span>
              <div>
                <strong>Staff</strong>
                <small>Manage team access and roles</small>
              </div>
              <span aria-hidden="true">→</span>
            </Link>
            <Link className={styles.actionCard} href="/partner/earnings">
              <span className={styles.actionIcon} aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="12" y1="1" x2="12" y2="23" />
                  <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
              </span>
              <div>
                <strong>Earnings</strong>
                <small>View payouts and transactions</small>
              </div>
              <span aria-hidden="true">→</span>
            </Link>
          </div>
        </section>
      )}
    </>
  );
}

function Metric({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value: string;
  detail: string;
  tone?: "live" | "pending" | "error" | "neutral";
}) {
  return (
    <article className={`${styles.metric} ${styles[`metric--${tone}`]}`} data-tone={tone}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{detail}</small>
    </article>
  );
}

function ProfileEditor({
  restaurant,
  onRefresh,
}: {
  restaurant: PartnerRestaurant;
  onRefresh: () => Promise<void>;
}) {
  const weekdays = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
  type Weekday = (typeof weekdays)[number];
  type DaySchedule = Record<Weekday, { enabled: boolean; open: string; close: string }>;
  type PeakSlot = { start: string; end: string; deliveryDelayMinutes: number };
  type PeakSchedule = Record<Weekday, PeakSlot[]>;
  const defaultSchedule = Object.fromEntries(weekdays.map((day) => [day, { enabled: true, open: "09:00", close: "22:00" }])) as DaySchedule;
  const existingSchedule = restaurant.businessHours as Record<string, unknown> | null;
  const initialSchedule = weekdays.reduce((result, day) => {
    const entry = existingSchedule?.[day] as Record<string, unknown> | undefined;
    const slot = Array.isArray(entry?.slots) ? entry.slots[0] as Record<string, unknown> | undefined : entry;
    result[day] = { enabled: entry?.closed !== true, open: typeof slot?.open === "string" ? slot.open : typeof slot?.start === "string" ? slot.start : defaultSchedule[day].open, close: typeof slot?.close === "string" ? slot.close : typeof slot?.end === "string" ? slot.end : defaultSchedule[day].close };
    return result;
  }, {} as DaySchedule);
  const initialPeakSchedule = weekdays.reduce((result, day) => {
    const entry = existingSchedule?.[day] as Record<string, unknown> | undefined;
    const slots = Array.isArray(entry?.peakSlots) ? entry.peakSlots : [];
    result[day] = slots.filter((slot): slot is Record<string, unknown> => Boolean(slot && typeof slot === "object" && !Array.isArray(slot))).map((slot) => ({
      start: typeof slot.start === "string" ? slot.start : "12:00",
      end: typeof slot.end === "string" ? slot.end : "14:00",
      deliveryDelayMinutes: typeof slot.deliveryDelayMinutes === "number" ? slot.deliveryDelayMinutes : 15,
    }));
    return result;
  }, {} as PeakSchedule);
  const [message, setMessage] = useState<string | null>(null);
  const [schedule, setSchedule] = useState<DaySchedule>(initialSchedule);
  const [peakSchedule, setPeakSchedule] = useState<PeakSchedule>(initialPeakSchedule);
  const [logoPreview, setLogoPreview] = useState(restaurant.logoUrl ?? "");
  const [coverPreview, setCoverPreview] = useState(restaurant.coverImageUrl ?? "");
  const weekSchedule = schedule.monday;
  const allWeekdaysEnabled = weekdays.every((day) => schedule[day].enabled);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setMessage("Saving…");
    try {
      await partnerApiService.updateRestaurant(restaurant.id, {
        displayName: data.get("displayName"),
        description: data.get("description"),
        logoUrl: data.get("logoUrl"),
        coverImageUrl: data.get("coverImageUrl"),
        publicPhone: data.get("publicPhone"),
        cuisines: String(data.get("cuisines") ?? "")
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean),
        businessHours: { mode: "AUTO", ...Object.fromEntries(weekdays.map((day) => [day, schedule[day].enabled ? { slots: [{ start: schedule[day].open, end: schedule[day].close, deliveryDelayMinutes: 0 }], peakSlots: peakSchedule[day] } : { closed: true }])) },
        minimumOrderMinor: Number(data.get("minimumOrderMinor")),
        deliveryFeeMinor: Number(data.get("deliveryFeeMinor")),
        deliveryRadiusKm: Number(data.get("deliveryRadiusKm")),
        operationalStatus: data.get("operationalStatus"),
        publicationStatus: data.get("publicationStatus"),
      });
      setMessage("Profile saved and audited.");
      toast.success("Profile saved", { description: "Your restaurant settings are now up to date." });
      await onRefresh();
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Profile update failed.";
      setMessage(detail);
      toast.error("Could not save profile", { description: detail });
    }
  }
  return (
    <>
      {/* Page Introduction */}
      <section className={styles.pageIntro} aria-labelledby="profile-title">
        <div>
          <p className={styles.eyebrow}>Restaurant Profile</p>
          <h1 id="profile-title">Public Restaurant Information</h1>
          <p className={styles.pageDescription}>
            Manage your restaurant's public identity, operational configuration, and customer-facing details.
          </p>
        </div>
      </section>

      {/* Status Notice */}
      <section className={styles.statusNotice}>
        <p className={styles.notice}>
          <strong>Approval Status:</strong> {restaurant.approvalStatus}. This Admin-controlled state cannot be edited here.
        </p>
      </section>

      {message && (
        <section className={styles.statusNotice}>
          <p className={styles.notice} role="status">{message}</p>
        </section>
      )}

      {/* Public Restaurant Information */}
      <section className={styles.panel} aria-labelledby="public-info-title">
        <header>
          <span className={styles.eyebrow}>PUBLIC INFORMATION</span>
          <h2 id="public-info-title">Restaurant Identity</h2>
          <p className={styles.notice}>
            These details are visible to customers on the marketplace.
          </p>
        </header>
        <form className={`${styles.form} ${styles.profileForm}`} onSubmit={submit}>
          <div className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Basic Information</h3>
            <label className={styles.formField}>
              <span>Display Name</span>
              <input
                className={styles.formInput}
                defaultValue={restaurant.displayName}
                name="displayName"
                required
              />
            </label>
            <label className={styles.formField}>
              <span>Public Phone</span>
              <input
                className={styles.formInput}
                defaultValue={restaurant.publicPhone ?? ""}
                name="publicPhone"
                placeholder="+91 98765 43210"
              />
            </label>
            <label className={styles.formField}>
              <span>Cuisines</span>
              <input
                className={styles.formInput}
                defaultValue={restaurant.cuisines.join(", ")}
                name="cuisines"
                placeholder="Italian, Pizza, Pasta"
              />
            </label>
            <label className={styles.formField}>
              <span>Description</span>
              <textarea
                className={styles.formTextarea}
                defaultValue={restaurant.description ?? ""}
                name="description"
                placeholder="Describe your restaurant..."
              />
            </label>
          </div>

          <div className={`${styles.formSection} ${styles.mediaSection}`}>
            <div className={styles.sectionHeadingRow}>
              <div>
                <h3 className={styles.formSectionTitle}>Restaurant imagery</h3>
                <p className={styles.sectionHint}>Add a logo and cover image customers can recognise on the marketplace.</p>
              </div>
            </div>
            <div className={styles.imageFieldGrid}>
              <label className={styles.imageField}>
                <span>Logo image URL</span>
                <div className={styles.imagePreviewBox} data-empty={!logoPreview}>
                  {logoPreview ? <img src={logoPreview} alt="Restaurant logo preview" /> : <span>Logo preview</span>}
                  {logoPreview ? <span className={styles.imagePreviewBadge}>Live preview</span> : null}
                </div>
                <input
                  className={styles.formInput}
                  defaultValue={restaurant.logoUrl ?? ""}
                  name="logoUrl"
                  placeholder="https://…"
                  type="url"
                  onChange={(event) => setLogoPreview(event.target.value)}
                />
              </label>
              <label className={styles.imageField}>
                <span>Cover image URL</span>
                <div className={`${styles.imagePreviewBox} ${styles.coverPreviewBox}`} data-empty={!coverPreview}>
                  {coverPreview ? <img src={coverPreview} alt="Restaurant cover preview" /> : <span>Cover preview</span>}
                  {coverPreview ? <span className={styles.imagePreviewBadge}>Live preview</span> : null}
                </div>
                <input
                  className={styles.formInput}
                  defaultValue={restaurant.coverImageUrl ?? ""}
                  name="coverImageUrl"
                  placeholder="https://…"
                  type="url"
                  onChange={(event) => setCoverPreview(event.target.value)}
                />
              </label>
            </div>
          </div>

          {/* Order & Delivery Configuration */}
          <div className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Order & Delivery Configuration</h3>
            <label className={styles.formField}>
              <span>Minimum Order (minor units)</span>
              <input
                className={styles.formInput}
                defaultValue={restaurant.minimumOrderMinor}
                min="0"
                name="minimumOrderMinor"
                type="number"
              />
            </label>
            <label className={styles.formField}>
              <span>Delivery Fee (minor units)</span>
              <input
                className={styles.formInput}
                defaultValue={restaurant.deliveryFeeMinor}
                min="0"
                name="deliveryFeeMinor"
                type="number"
              />
            </label>
            <label className={styles.formField}>
              <span>Maximum Delivery Radius (km)</span>
              <input
                className={styles.formInput}
                defaultValue={restaurant.deliveryRadiusKm ?? 12}
                min="1"
                max="100"
                name="deliveryRadiusKm"
                type="number"
              />
              <small>Customers outside this distance cannot place delivery orders when coordinates are available.</small>
            </label>
          </div>

          {/* Weekly opening schedule */}
          <div className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Opening and closing times</h3>
            <p className={styles.sectionHint}>
              Set one opening and closing window for the entire week. The restaurant will automatically be considered open during these hours and closed outside them.
            </p>
            <div className={styles.hoursSchedule}>
              <div className={styles.hoursDay}>
                <label className={styles.hoursDayName}>
                  <input
                    aria-label="All weekdays"
                    checked={allWeekdaysEnabled}
                    type="checkbox"
                    onChange={(event) => setSchedule((current) => Object.fromEntries(
                      weekdays.map((day) => [day, { ...current[day], enabled: event.target.checked }]),
                    ) as DaySchedule)}
                  />
                  <span>All weekdays</span>
                </label>
                <label className={styles.hoursField}>
                  <span>Opens</span>
                  <input
                    aria-label="Weekly opening time"
                    className={styles.formInput}
                    disabled={!allWeekdaysEnabled}
                    type="time"
                    value={weekSchedule.open}
                    onChange={(event) => setSchedule((current) => Object.fromEntries(
                      weekdays.map((day) => [day, { ...current[day], open: event.target.value }]),
                    ) as DaySchedule)}
                  />
                </label>
                <label className={styles.hoursField}>
                  <span>Closes</span>
                  <input
                    aria-label="Weekly closing time"
                    className={styles.formInput}
                    disabled={!allWeekdaysEnabled}
                    type="time"
                    value={weekSchedule.close}
                    onChange={(event) => setSchedule((current) => Object.fromEntries(
                      weekdays.map((day) => [day, { ...current[day], close: event.target.value }]),
                    ) as DaySchedule)}
                  />
                </label>
                {!allWeekdaysEnabled && <span className={styles.closedDay}>Closed all week</span>}
              </div>
            </div>
          </div>

          {/* Peak-hour delivery windows */}
          <div className={styles.formSection}>
            <div className={styles.sectionHeadingRow}>
              <div>
                <h3 className={styles.formSectionTitle}>Peak hours and delivery delay</h3>
                <p className={styles.sectionHint}>Add multiple peak windows per day. Orders placed in a peak window use the delay you configure.</p>
              </div>
              <button
                className={styles.secondary}
                type="button"
                onClick={() => setPeakSchedule((current) => Object.fromEntries(weekdays.map((day) => [day, current.monday.map((slot) => ({ ...slot }))])) as PeakSchedule)}
              >
                Apply Monday to all weekdays
              </button>
            </div>
            <div className={styles.peakSchedule}>
              {weekdays.map((day) => (
                <div className={styles.peakDay} key={day}>
                  <div className={styles.peakDayHeader}>
                    <strong>{day}</strong>
                    <button
                      className={styles.textButton}
                      type="button"
                      onClick={() => setPeakSchedule((current) => ({ ...current, [day]: [...current[day], { start: "18:00", end: "21:00", deliveryDelayMinutes: 15 }] }))}
                    >
                      + Add peak window
                    </button>
                  </div>
                  {peakSchedule[day].length === 0 ? <small className={styles.peakEmpty}>No peak window configured</small> : null}
                  {peakSchedule[day].map((slot, index) => (
                    <div className={styles.peakSlot} key={`${day}-${index}`}>
                      <label className={styles.hoursField}>
                        <span>Starts</span>
                        <input
                          aria-label={`${day} peak window ${index + 1} start`}
                          className={styles.formInput}
                          type="time"
                          value={slot.start}
                          onChange={(event) => setPeakSchedule((current) => ({ ...current, [day]: current[day].map((item, itemIndex) => itemIndex === index ? { ...item, start: event.target.value } : item) }))}
                        />
                      </label>
                      <label className={styles.hoursField}>
                        <span>Ends</span>
                        <input
                          aria-label={`${day} peak window ${index + 1} end`}
                          className={styles.formInput}
                          type="time"
                          value={slot.end}
                          onChange={(event) => setPeakSchedule((current) => ({ ...current, [day]: current[day].map((item, itemIndex) => itemIndex === index ? { ...item, end: event.target.value } : item) }))}
                        />
                      </label>
                      <label className={styles.hoursField}>
                        <span>Delay (minutes)</span>
                        <input
                          aria-label={`${day} peak window ${index + 1} delay`}
                          className={styles.formInput}
                          min="0"
                          max="180"
                          type="number"
                          value={slot.deliveryDelayMinutes}
                          onChange={(event) => setPeakSchedule((current) => ({ ...current, [day]: current[day].map((item, itemIndex) => itemIndex === index ? { ...item, deliveryDelayMinutes: Number(event.target.value) } : item) }))}
                        />
                      </label>
                      <button className={styles.textButton} type="button" onClick={() => setPeakSchedule((current) => ({ ...current, [day]: current[day].filter((_, itemIndex) => itemIndex !== index) }))}>Remove</button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Restaurant Status */}
          <div className={styles.formSection}>
            <h3 className={styles.formSectionTitle}>Operational Status</h3>
            <label className={styles.formField}>
              <span>Operational Status</span>
              <select
                className={styles.formSelect}
                defaultValue={restaurant.operationalStatus}
                name="operationalStatus"
              >
                <option value="OPEN">Open</option>
                <option value="CLOSED">Closed</option>
                <option value="PAUSED">Paused</option>
                <option value="TEMPORARILY_UNAVAILABLE">Temporarily Unavailable</option>
              </select>
              <small>Live availability is calculated automatically from the weekly opening schedule.</small>
            </label>
            <label className={styles.formField}>
              <span>Publication Status</span>
              <select
                className={styles.formSelect}
                defaultValue={restaurant.publicationStatus}
                name="publicationStatus"
              >
                <option value="UNPUBLISHED">Unpublished</option>
                <option value="PUBLISHED">Published</option>
                <option value="UNPUBLISHED_BY_PARTNER">Unpublished by Partner</option>
              </select>
            </label>
          </div>

          <div className={styles.formActions}>
            <button className={styles.primary} type="submit">
              Save Profile
            </button>
          </div>
        </form>
      </section>
    </>
  );
}

interface MenuMessage {
  text: string;
  tone: "SUCCESS" | "ERROR";
}

function customizationInput(value: FormDataEntryValue | null) {
  if (typeof value !== "string" || !value.trim()) return null;
  return JSON.parse(value) as unknown;
}

function customizationJson(value: unknown) {
  return value ? JSON.stringify(value, null, 2) : "";
}

const servingUnitOptions = [
  ["PLATE", "Plate"],
  ["BOWL", "Bowl"],
  ["GLASS", "Glass"],
  ["CUP", "Cup"],
  ["PIECE", "Piece"],
  ["BOX", "Box"],
  ["PACK", "Pack"],
  ["KG", "Kilogram"],
  ["LITRE", "Litre"],
] as const;

function servingUnitLabel(value: string | undefined) {
  return servingUnitOptions.find(([key]) => key === value)?.[1] ?? "Plate";
}

function MenuManager({
  restaurant,
  section,
}: {
  restaurant: PartnerRestaurant;
  section: PartnerSection;
}) {
  const [menu, setMenu] = useState<PartnerMenu | null>(null);
  const [message, setMessage] = useState<MenuMessage | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [appliedCategorySearch, setAppliedCategorySearch] = useState("");
  const [menuType, setMenuType] = useState<"" | "FOOD" | "DRINK">("");
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogStatus, setCatalogStatus] = useState<"ALL" | "AVAILABLE" | "UNAVAILABLE">("ALL");
  const [catalogType, setCatalogType] = useState<"ALL" | "FOOD" | "DRINK">("ALL");
  const [approvedCategories, setApprovedCategories] = useState<Awaited<ReturnType<typeof partnerApiService.categories>>>([]);
  const [selectedCategoryId, setSelectedCategoryId] = useState("");
  const load = useCallback(
    async (clearMessage = true) => {
      try {
        const [nextMenu, nextCategories] = await Promise.all([partnerApiService.menu(restaurant.id), partnerApiService.categories()]);
        setMenu(nextMenu);
        setApprovedCategories(nextCategories);
        if (clearMessage) setMessage(null);
      } catch (error) {
        setMessage({
          text: error instanceof Error ? error.message : "Menu could not be loaded.",
          tone: "ERROR",
        });
      }
    },
    [restaurant.id],
  );
  useEffect(() => {
    void load();
  }, [load]);
  async function refreshMenu() {
    setRefreshing(true);
    try {
      await load(false);
      setMessage({ text: "Menu updated with the latest catalog data.", tone: "SUCCESS" });
    } finally {
      setRefreshing(false);
    }
  }
  const itemCount = useMemo(
    () => menu?.categories.reduce((total, category) => total + category.items.length, 0) ?? 0,
    [menu],
  );
  const categoryOptions = useMemo(
    () => approvedCategories.filter((category) => {
      const searchable = `${category.name} ${category.description ?? ""}`.toLocaleLowerCase();
      const isDrink = /beverage|drink|coffee|tea|juice|cooler|smoothie|shake/.test(searchable);
      const matchesType = menuType === "DRINK" ? isDrink : menuType === "FOOD" ? !isDrink : false;
      return matchesType && category.name.toLocaleLowerCase().includes(appliedCategorySearch.trim().toLocaleLowerCase());
    }),
    [appliedCategorySearch, approvedCategories, menuType],
  );

  function chooseMenuType(value: "" | "FOOD" | "DRINK") {
    setMenuType(value);
    setCategorySearch("");
    setAppliedCategorySearch("");
    setSelectedCategoryId("");
  }

  async function selectCategory(value: string) {
    if (!value) { setSelectedCategoryId(""); return; }
    const existing = menu?.categories.find((category) => category.name === value);
    if (existing) { setSelectedCategoryId(existing.id); return; }
    const category = approvedCategories.find((item) => item.id === value);
    if (!category) return;
    try {
      const created = await partnerApiService.createCategory(restaurant.id, { name: category.name, description: category.description, displayOrder: category.displayOrder });
      setSelectedCategoryId(created.id);
      await load(false);
    } catch (error) { setMessage({ text: error instanceof Error ? error.message : "Category could not be added.", tone: "ERROR" }); }
  }

  async function addItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    try {
      await partnerApiService.createItem(restaurant.id, {
        categoryId: data.get("categoryId"),
        name: data.get("name"),
        description: data.get("description"),
        imageUrl: data.get("imageUrl"),
        priceMinor: Number(data.get("priceMinor")),
        dietaryType: data.get("dietaryType"),
        availability: data.get("availability"),
        servingUnit: data.get("servingUnit"),
        displayOrder: Number(data.get("displayOrder")),
        customizationOptions: customizationInput(data.get("customizationOptions")),
      });
      form.reset();
      await load(false);
      setMessage({ text: "Menu item saved as a draft and queued for Admin approval.", tone: "SUCCESS" });
      toast.success("Menu item saved", { description: "The item was queued for Admin approval." });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Item could not be created.";
      setMessage({
        text: detail,
        tone: "ERROR",
      });
      toast.error("Could not save menu item", { description: detail });
    }
  }

  async function editItem(event: FormEvent<HTMLFormElement>, itemId: string) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      await partnerApiService.updateItem(itemId, {
        name: data.get("name"),
        description: data.get("description"),
        imageUrl: data.get("imageUrl"),
        priceMinor: Number(data.get("priceMinor")),
        dietaryType: data.get("dietaryType"),
        availability: data.get("availability"),
        servingUnit: data.get("servingUnit"),
        publicationStatus: "DRAFT",
        displayOrder: Number(data.get("displayOrder")),
        customizationOptions: customizationInput(data.get("customizationOptions")),
      });
      await load(false);
      setMessage({ text: "Menu item changes are saved as a draft and queued for Admin approval.", tone: "SUCCESS" });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Item could not be updated.";
      setMessage({
        text: detail,
        tone: "ERROR",
      });
      toast.error("Could not save menu item", { description: detail });
    }
  }
  async function toggleItem(
    item: PartnerMenu["categories"][number]["items"][number],
    field: "availability",
  ) {
    const value = item.availability === "AVAILABLE" ? "UNAVAILABLE" : "AVAILABLE";
    try {
      await partnerApiService.updateItem(item.id, { [field]: value });
      await load(false);
      setMessage({
        text:
          `${item.name} availability changed to ${value}.`,
        tone: "SUCCESS",
      });
      toast.success("Availability updated", { description: `${item.name} is now ${value.toLowerCase()}.` });
    } catch (error) {
      const detail = error instanceof Error ? error.message : "Item could not be updated.";
      setMessage({
        text: detail,
        tone: "ERROR",
      });
      toast.error("Could not update availability", { description: detail });
    }
  }
  if (section === "catalog") {
    const catalogItems = menu?.categories.flatMap((category) => category.items.map((item) => ({ item, category }))) ?? [];
    const normalizedSearch = catalogSearch.trim().toLocaleLowerCase();
    const filteredItems = catalogItems.filter(({ item, category }) => {
      const matchesSearch = !normalizedSearch || `${item.name} ${category.name}`.toLocaleLowerCase().includes(normalizedSearch);
      const matchesStatus = catalogStatus === "ALL" || item.availability === catalogStatus;
      const categoryText = `${item.name} ${category.name} ${item.description ?? ""}`.toLocaleLowerCase();
      const isDrink = /beverage|drink|coffee|tea|juice|cooler|smoothie|shake|latte|lemonade/.test(categoryText);
      const matchesType = catalogType === "ALL" || (catalogType === "DRINK" ? isDrink : !isDrink);
      return matchesSearch && matchesStatus && matchesType;
    });
    const publishedCount = catalogItems.filter(({ item }) => item.publicationStatus === "PUBLISHED").length;
    const draftCount = catalogItems.length - publishedCount;
    return (
      <div className={styles.catalogWorkspace}>
        <header className={styles.catalogHero}>
          <div>
            <p className={styles.eyebrow}>AUTHORITATIVE CATALOG</p>
            <h1>Everything customers can order</h1>
            <p>Review your categories, pricing, availability, and approval status from one focused workspace.</p>
          </div>
          <button className={styles.secondary} type="button" onClick={() => void refreshMenu()} disabled={refreshing}>
            {refreshing ? "Updating…" : "Refresh catalog"}
          </button>
        </header>
        {message ? <p className={message.tone === "ERROR" ? styles.error : styles.notice} role={message.tone === "ERROR" ? "alert" : "status"}>{message.text}</p> : null}
        <div className={styles.catalogStats}>
          <article><span>Categories</span><strong>{menu?.categories.length ?? 0}</strong><small>Approved menu groups</small></article>
          <article><span>Items</span><strong>{catalogItems.length}</strong><small>Across your menu</small></article>
          <article><span>Published</span><strong>{publishedCount}</strong><small>Visible after approval</small></article>
          <article><span>Drafts</span><strong>{draftCount}</strong><small>Still in review</small></article>
        </div>
        <section className={styles.catalogPanel}>
          <div className={styles.catalogToolbar}>
            <div>
              <h2>Menu items</h2>
              <p>{filteredItems.length} of {catalogItems.length} items shown</p>
            </div>
            <div className={styles.catalogFilters}>
              <input className={styles.formInput} value={catalogSearch} onChange={(event) => setCatalogSearch(event.target.value)} placeholder="Search items or categories" aria-label="Search catalog" />
              <select className={styles.formSelect} value={catalogType} onChange={(event) => setCatalogType(event.target.value as "ALL" | "FOOD" | "DRINK")} aria-label="Filter food or drink">
                <option value="ALL">Food &amp; drink</option>
                <option value="FOOD">Food only</option>
                <option value="DRINK">Drink only</option>
              </select>
              <select className={styles.formSelect} value={catalogStatus} onChange={(event) => setCatalogStatus(event.target.value as "ALL" | "AVAILABLE" | "UNAVAILABLE")} aria-label="Filter availability">
                <option value="ALL">All availability</option>
                <option value="AVAILABLE">Available</option>
                <option value="UNAVAILABLE">Unavailable</option>
              </select>
            </div>
          </div>
          {filteredItems.length ? <div className={styles.catalogItemGrid}>
            {filteredItems.map(({ item, category }) => (
              <article className={styles.catalogItemCard} key={item.id}>
                <div className={styles.catalogItemImage}>
                  {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" /> : <span><UtensilsIcon /></span>}
                  <span className={`${styles.status} ${item.availability === "AVAILABLE" ? styles.statusLive : styles.statusPending}`}>{item.availability}</span>
                </div>
                <div className={styles.catalogItemBody}>
                  <div className={styles.catalogItemMeta}><span>{category.name}</span><span>{item.publicationStatus}</span></div>
                  <h3>{item.name}</h3>
                  <p>{item.description || "No description added yet."}</p>
                  <strong>{item.currency} {(item.priceMinor / 100).toFixed(2)} <small>per {servingUnitLabel(item.servingUnit).toLowerCase()}</small></strong>
                  <div className={styles.catalogItemActions}>
                    <button className={styles.secondary} type="button" onClick={() => void toggleItem(item, "availability")}>{item.availability === "AVAILABLE" ? "Mark unavailable" : "Make available"}</button>
                    <details className={styles.catalogEdit}><summary>Edit item</summary><form className={styles.form} onSubmit={(event) => void editItem(event, item.id)}>
                      <label className={styles.formField}><span>Name</span><input className={styles.formInput} defaultValue={item.name} name="name" required /></label>
                      <label className={styles.formField}><span>Price, minor units</span><input className={styles.formInput} defaultValue={item.priceMinor} min="0" name="priceMinor" required type="number" /></label>
                      <label className={styles.formField}><span>Served as</span><select className={styles.formSelect} defaultValue={item.servingUnit ?? "PLATE"} name="servingUnit">{servingUnitOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
                      <label className={styles.formField}><span>Dietary type</span><select className={styles.formSelect} defaultValue={item.dietaryType} name="dietaryType"><option>VEG</option><option>NON_VEG</option><option>VEGAN</option><option>EGG</option><option>OTHER</option><option>ALCOHOLIC</option><option>NON_ALCOHOLIC</option></select></label>
                      <label className={styles.formField}><span>Availability</span><select className={styles.formSelect} defaultValue={item.availability} name="availability"><option>AVAILABLE</option><option>UNAVAILABLE</option></select></label>
                      <label className={styles.formField}><span>Description</span><textarea className={styles.formTextarea} defaultValue={item.description ?? ""} name="description" /></label>
                      <label className={styles.formField}><span>Photo URL</span><input className={styles.formInput} defaultValue={item.imageUrl ?? ""} name="imageUrl" type="url" /></label>
                      <label className={styles.formField}><span>Display order</span><input className={styles.formInput} defaultValue={item.displayOrder} min="0" name="displayOrder" type="number" /></label>
                      <label className={styles.formField}><span>Customizations JSON</span><textarea className={`${styles.formTextarea} ${styles.customizationTextarea}`} defaultValue={customizationJson(item.customizationOptions)} name="customizationOptions" rows={5} spellCheck={false} /></label>
                      <button className={styles.primary} type="submit">Submit changes for Admin approval</button>
                    </form></details>
                  </div>
                </div>
              </article>
            ))}
          </div> : <div className={styles.catalogEmpty}><strong>No matching items</strong><span>Try another search or availability filter.</span></div>}
        </section>
      </div>
    );
  }
  return (
    <div className={styles.menuWorkspace}>
      <div className={styles.menuToolbar}>
        <div>
          <strong>Keep your menu up to date</strong>
          <span>Refresh the latest categories, items, prices, and availability.</span>
        </div>
        <button className={styles.secondary} type="button" onClick={() => void refreshMenu()} disabled={refreshing}>
          {refreshing ? "Updating…" : "Update menu"}
        </button>
      </div>
      {message ? (
        <p
          className={message.tone === "ERROR" ? styles.error : styles.notice}
          role={message.tone === "ERROR" ? "alert" : "status"}
        >
          {message.text}
        </p>
      ) : null}
      <Metric
        label="Categories"
        value={String(menu?.categories.length ?? 0)}
        detail="One authoritative menu"
      />
      <Metric label="Items" value={String(itemCount)} detail="Integer minor-unit prices" />
      {section === "menu" || section === "items" ? (
        <section className={`${styles.panel} ${styles.menuItemPanel}`}>
          <p className={styles.eyebrow}>Create item</p>
          <h2>Add a priced menu item</h2>
          <form className={`${styles.form} ${styles.menuCreateForm} ${styles.menuItemCreateForm}`} onSubmit={addItem}>
            <label className={styles.formField}>
              <span>Category</span>
              <select className={styles.formSelect} aria-label="Food or drink" value={menuType} onChange={(event) => chooseMenuType(event.target.value as "" | "FOOD" | "DRINK")}>
                <option value="">Choose food or drink</option>
                <option value="FOOD">Food</option>
                <option value="DRINK">Drink</option>
              </select>
              {menuType ? <>
                <div className={styles.formFieldGrid}>
                  <input className={styles.formInput} value={categorySearch} onChange={(event) => setCategorySearch(event.target.value)} placeholder={`Search ${menuType === "DRINK" ? "drink" : "food"} categories`} />
                  <button className={styles.secondary} type="button" onClick={() => setAppliedCategorySearch(categorySearch)}>Search</button>
                </div>
                <select className={styles.formSelect} name="categoryId" onChange={(event) => void selectCategory(event.target.value)} required value={selectedCategoryId || ""}>
                  <option value="">Choose {menuType === "DRINK" ? "drink" : "food"} category</option>
                  {categoryOptions.map((category) => (
                    <option key={category.id} value={menu?.categories.find((item) => item.name === category.name)?.id ?? category.id}>
                      {category.name} · {category.classification}
                    </option>
                  ))}
                </select>
              </> : <small>Select Food or Drink to load the relevant categories and dietary options.</small>}
            </label>
            <label className={styles.formField}>
              <span>Name</span>
              <input className={styles.formInput} name="name" required />
            </label>
            <label className={styles.formField}>
              <span>Price, minor units</span>
              <input className={styles.formInput} min="0" name="priceMinor" required type="number" />
            </label>
            <label className={styles.formField}>
              <span>Served as</span>
              <select className={styles.formSelect} defaultValue="PLATE" name="servingUnit">
                {servingUnitOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
              <small>Choose how customers should understand one unit of this item.</small>
            </label>
            <label className={styles.formField}>
              <span>Dietary type</span>
              <select className={styles.formSelect} key={menuType} disabled={!menuType} name="dietaryType">
                {menuType === "DRINK" ? <>
                  <option>NON_ALCOHOLIC</option>
                  <option>ALCOHOLIC</option>
                </> : <>
                  <option>VEG</option>
                  <option>NON_VEG</option>
                  <option>VEGAN</option>
                  <option>EGG</option>
                  <option>OTHER</option>
                </>}
              </select>
            </label>
            <label className={styles.formField}>
              <span>Availability</span>
              <select className={styles.formSelect} defaultValue="AVAILABLE" name="availability">
                <option>AVAILABLE</option>
                <option>UNAVAILABLE</option>
              </select>
            </label>
            <label className={styles.formField}>
              <span>Display order</span>
              <input className={styles.formInput} defaultValue="0" min="0" name="displayOrder" required type="number" />
            </label>
            <label className={styles.formField}>
              <span>Description</span>
              <textarea className={styles.formTextarea} name="description" />
            </label>
            <label className={styles.formField}>
              <span>Food or drink photo</span>
              <input className={styles.formInput} name="imageUrl" placeholder="Paste a hosted image URL" type="url" />
              <small>Use a clear photo of the dish or drink. The image appears on your customer menu.</small>
            </label>
            <label className={styles.formField}>
              <span>Optional customizations (name, ingredients, choices)</span>
              <textarea
                className={`${styles.formTextarea} ${styles.customizationTextarea}`}
                aria-describedby="customization-format-help"
                name="customizationOptions"
                placeholder={'[\n  {"name":"Size","options":[{"name":"Regular","priceDeltaMinor":0}]}\n]'}
                rows={5}
                spellCheck={false}
              />
              <small id="customization-format-help">
                Optional JSON only. Use it for ingredient or choice names; leave blank when the item has no customizations. Prices are integer minor units.
              </small>
            </label>
            <div className={styles.actions}>
              <button className={styles.primary} disabled={!menuType || !selectedCategoryId} type="submit">
                Create draft item
              </button>
            </div>
          </form>
        </section>
      ) : null}
      {section !== "menu" ? <><section className={styles.panelWide}>
        <p className={styles.eyebrow}>ADMIN-APPROVED CATALOG</p>
        <h2>Menu categories</h2>
        <div className={styles.list}>
          {menu?.categories.map((category) => (
            <div className={styles.row} key={category.id}>
              <div>
                <strong>{category.name}</strong>
                <small>{category.description ?? "No description"}</small>
              </div>
              <span className={`${styles.status} ${category.publicationStatus === "PUBLISHED" ? styles.statusLive : styles.statusPending}`}>{category.publicationStatus}</span>
              <small className={styles.statusDetail}>Category publication is controlled by Admin.</small>
            </div>
          ))}
        </div>
      </section>
      <section className={styles.panelWide}>
        <p className={styles.eyebrow}>Authoritative catalog</p>
        <h2>Menu items</h2>
        <div className={styles.list}>
          {menu?.categories.flatMap((category) =>
            category.items.map((item) => (
              <div className={styles.row} key={item.id}>
                <div className={styles.menuItemThumb} aria-hidden="true">
                  {item.imageUrl ? <img src={item.imageUrl} alt="" loading="lazy" /> : <span><UtensilsIcon /></span>}
                </div>
                <div>
                  <strong>{item.name}</strong>
                  <small>{category.name}</small>
                </div>
                <span>
                  {item.currency} {(item.priceMinor / 100).toFixed(2)} <small>per {servingUnitLabel(item.servingUnit).toLowerCase()}</small>
                </span>
                <span className={`${styles.status} ${item.publicationStatus === "PUBLISHED" ? styles.statusLive : styles.statusPending}`}>{item.publicationStatus}</span>
                <span className={`${styles.status} ${item.availability === "AVAILABLE" ? styles.statusLive : styles.statusPending}`}>{item.availability}</span>
                <div className={styles.actions}>
                  <span className={styles.statusDetail}>Publication requires Admin approval</span>
                  <button
                    aria-label={`${item.availability === "AVAILABLE" ? "Mark" : "Make"} ${item.name} ${item.availability === "AVAILABLE" ? "unavailable" : "available"}`}
                    className={styles.secondary}
                    onClick={() => void toggleItem(item, "availability")}
                    type="button"
                  >
                    Toggle availability
                  </button>
                </div>
                <details className={styles.editor}>
                  <summary>Edit item</summary>
                  <form className={styles.form} onSubmit={(event) => void editItem(event, item.id)}>
                    <label className={styles.formField}>
                      <span>Name</span>
                      <input className={styles.formInput} defaultValue={item.name} name="name" required />
                    </label>
                    <label className={styles.formField}>
                      <span>Price, minor units</span>
                      <input
                        className={styles.formInput}
                        defaultValue={item.priceMinor}
                        min="0"
                        name="priceMinor"
                        required
                        type="number"
                      />
                    </label>
                    <label className={styles.formField}>
                      <span>Served as</span>
                      <select className={styles.formSelect} defaultValue={item.servingUnit ?? "PLATE"} name="servingUnit">
                        {servingUnitOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                    <label className={styles.formField}>
                      <span>Dietary type</span>
                      <select className={styles.formSelect} defaultValue={item.dietaryType} name="dietaryType">
                        <option>VEG</option>
                        <option>NON_VEG</option>
                        <option>VEGAN</option>
                        <option>EGG</option>
                        <option>OTHER</option>
                      </select>
                    </label>
                    <label className={styles.formField}>
                      <span>Availability</span>
                      <select className={styles.formSelect} defaultValue={item.availability} name="availability">
                        <option>AVAILABLE</option>
                        <option>UNAVAILABLE</option>
                      </select>
                    </label>
                    <label className={styles.formField}>
                      <span>Display order</span>
                      <input
                        className={styles.formInput}
                        defaultValue={item.displayOrder}
                        min="0"
                        name="displayOrder"
                        required
                        type="number"
                      />
                    </label>
                    <label className={styles.formField}>
                      <span>Description</span>
                      <textarea className={styles.formTextarea} defaultValue={item.description ?? ""} name="description" />
                    </label>
                    <label className={styles.formField}>
                      <span>Food or drink photo</span>
                      <input className={styles.formInput} defaultValue={item.imageUrl ?? ""} name="imageUrl" placeholder="Paste a hosted image URL" type="url" />
                      <small>Use a clear photo of the dish or drink. The image appears on your customer menu.</small>
                    </label>
                    <label className={styles.formField}>
                      <span>Optional customizations (name, ingredients, choices)</span>
                      <textarea
                        className={`${styles.formTextarea} ${styles.customizationTextarea}`}
                        defaultValue={customizationJson(item.customizationOptions)}
                        name="customizationOptions"
                        rows={5}
                        spellCheck={false}
                      />
                      <small>Leave blank if this item has no optional ingredients or choices.</small>
                    </label>
                    <div className={styles.actions}>
                      <button className={styles.primary} type="submit">
                        Submit changes for Admin approval
                      </button>
                    </div>
                  </form>
                </details>
              </div>
            )),
          ) ?? <p className={styles.empty}>Loading menu…</p>}
        </div>
      </section></> : null}
    </div>
  );
}

type PartnerOffer = {
  id: string;
  title: string;
  description: string;
  detail: string;
  status: "LIVE" | "SCHEDULED" | "DRAFT";
};

const seededPartnerOffers: PartnerOffer[] = [
  { id: "welcome-drink", title: "Welcome drink on orders over ₹299", description: "A demo offer for first-time customers ordering from your restaurant.", detail: "20% off · Ends 31 Oct 2026", status: "LIVE" },
  { id: "weekend-cooler", title: "Weekend cooler combo", description: "Save ₹50 when a customer adds any two beverages to their weekend order.", detail: "₹50 off · Starts 17 Oct 2026", status: "SCHEDULED" },
  { id: "happy-hour", title: "Happy hour delivery", description: "A draft promotion ready for your team to review before publishing.", detail: "Draft · Set your schedule", status: "DRAFT" },
];

function OffersManager({ restaurant }: { restaurant: PartnerRestaurant }) {
  const storageKey = `mealora-partner-offers-${restaurant.id}`;
  const [offers, setOffers] = useState<PartnerOffer[]>(seededPartnerOffers);
  const [loaded, setLoaded] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [discount, setDiscount] = useState("10");
  const [startsAt, setStartsAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [endsAt, setEndsAt] = useState("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setOffers(JSON.parse(saved) as PartnerOffer[]);
    } catch {
      // Keep the seeded preview if local storage is unavailable.
    } finally {
      setLoaded(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (loaded) window.localStorage.setItem(storageKey, JSON.stringify(offers));
  }, [loaded, offers, storageKey]);

  function createOffer(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;
    const startLabel = new Date(`${startsAt}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const endLabel = endsAt ? new Date(`${endsAt}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "No end date";
    setOffers((current) => [{ id: `offer-${Date.now()}`, title: cleanTitle, description: description.trim() || "Promotion created by your restaurant team.", detail: `${discount}% off · ${startLabel} – ${endLabel}`, status: "DRAFT" }, ...current]);
    setTitle("");
    setDescription("");
    setDiscount("10");
    setEndsAt("");
    setShowCreate(false);
  }

  function toggleOffer(id: string) {
    setOffers((current) => current.map((offer) => offer.id === id ? { ...offer, status: offer.status === "LIVE" ? "DRAFT" : "LIVE", detail: offer.status === "LIVE" ? `${offer.detail} · Paused` : offer.detail.replace(" · Paused", "") } : offer));
  }

  return (
    <section className={styles.panel} aria-labelledby="offers-title">
      <header>
        <span className={styles.eyebrow}>OFFERS</span>
        <h2 id="offers-title">Promotions & Offers</h2>
        <p className={styles.notice}>
          Create, review, and activate promotions for your restaurant. New offers start as drafts until your team activates them.
        </p>
      </header>
      <div className={styles.list}>
        {offers.map((offer) => (
          <article className={styles.row} key={offer.id}>
            <div className={styles.rowHeader}>
              <div>
                <h3>{offer.title}</h3>
                <p>{offer.description}</p>
              </div>
              <span className={`${styles.status} ${offer.status === "LIVE" ? styles.statusLive : styles.statusPending}`}>
                {offer.status}
              </span>
            </div>
            <small className={styles.statusDetail}>{offer.detail}</small>
            <div className={styles.formActions}>
              <button className={offer.status === "LIVE" ? styles.secondary : styles.primary} type="button" onClick={() => toggleOffer(offer.id)}>
                {offer.status === "LIVE" ? "Pause offer" : "Activate offer"}
              </button>
            </div>
          </article>
        ))}
      </div>
      {showCreate ? (
        <form className={styles.formSection} onSubmit={createOffer}>
          <div className={styles.formSectionTitle}><div><span className={styles.eyebrow}>NEW PROMOTION</span><h3>Create an offer</h3></div><button className={styles.secondary} type="button" onClick={() => setShowCreate(false)}>Cancel</button></div>
          <label className={styles.formField}><span>Offer title</span><input className={styles.formInput} required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. 15% off weekday orders" /></label>
          <label className={styles.formField}><span>Description</span><textarea className={styles.formTextarea} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Tell customers what this offer includes." /></label>
          <div className={styles.formFieldGrid}>
            <label className={styles.formField}><span>Discount (%)</span><input className={styles.formInput} type="number" min="1" max="100" value={discount} onChange={(event) => setDiscount(event.target.value)} /></label>
            <label className={styles.formField}><span>Starts</span><input className={styles.formInput} type="date" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>
            <label className={styles.formField}><span>Ends (optional)</span><input className={styles.formInput} type="date" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} /></label>
          </div>
          <div className={styles.formActions}><button className={styles.primary} type="submit">Save draft</button></div>
        </form>
      ) : (
        <div className={styles.formActions}><button className={styles.primary} type="button" onClick={() => setShowCreate(true)}>Create offer</button></div>
      )}
    </section>
  );
}

type PartnerStaffMember = {
  id: string;
  name: string;
  role: string;
  access: string;
  status: "ACTIVE" | "INVITED";
};

const seededPartnerStaff: PartnerStaffMember[] = [
  { id: "aarav-mehta", name: "Aarav Mehta", role: "Restaurant manager", access: "Full workspace access", status: "ACTIVE" },
  { id: "diya-shah", name: "Diya Shah", role: "Kitchen lead", access: "Orders and menu", status: "ACTIVE" },
  { id: "kabir-rao", name: "Kabir Rao", role: "Front-of-house", access: "Orders only", status: "INVITED" },
];

function StaffManager({ restaurant }: { restaurant: PartnerRestaurant }) {
  const storageKey = `mealora-partner-staff-${restaurant.id}`;
  const [staff, setStaff] = useState<PartnerStaffMember[]>(seededPartnerStaff);
  const [loaded, setLoaded] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("Front-of-house");
  const [access, setAccess] = useState("Orders only");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(storageKey);
      if (saved) setStaff(JSON.parse(saved) as PartnerStaffMember[]);
    } catch {
      // Keep seeded staff when browser storage is unavailable.
    } finally {
      setLoaded(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (loaded) window.localStorage.setItem(storageKey, JSON.stringify(staff));
  }, [loaded, staff, storageKey]);

  function inviteStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim();
    if (!cleanName || !cleanEmail) return;
    setStaff((current) => [{ id: `staff-${Date.now()}`, name: cleanName, role, access: `${access} · ${cleanEmail}`, status: "INVITED" }, ...current]);
    setName("");
    setEmail("");
    setRole("Front-of-house");
    setAccess("Orders only");
    setShowInvite(false);
  }

  return (
    <section className={styles.panel} aria-labelledby="staff-title">
      <header>
        <span className={styles.eyebrow}>TEAM</span>
        <h2 id="staff-title">Staff Management</h2>
        <p className={styles.notice}>
          Manage staff access and roles for your restaurant. New invitations are saved as pending until the team member accepts.
        </p>
      </header>
      <div className={styles.list}>
        {staff.map((member) => (
          <article className={styles.row} key={member.id}>
            <div className={styles.rowHeader}>
              <div>
                <h3>{member.name}</h3>
                <p>{member.role} · {member.access}</p>
              </div>
              <span className={`${styles.status} ${member.status === "ACTIVE" ? styles.statusLive : styles.statusPending}`}>
                {member.status}
              </span>
            </div>
          </article>
        ))}
      </div>
      {showInvite ? (
        <form className={styles.formSection} onSubmit={inviteStaff}>
          <div className={styles.formSectionTitle}><div><span className={styles.eyebrow}>NEW INVITATION</span><h3>Invite a team member</h3></div><button className={styles.secondary} type="button" onClick={() => setShowInvite(false)}>Cancel</button></div>
          <div className={styles.formFieldGrid}>
            <label className={styles.formField}><span>Full name</span><input className={styles.formInput} required value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Riya Kapoor" /></label>
            <label className={styles.formField}><span>Email address</span><input className={styles.formInput} required type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@restaurant.com" /></label>
            <label className={styles.formField}><span>Role</span><select className={styles.formSelect} value={role} onChange={(event) => setRole(event.target.value)}><option>Front-of-house</option><option>Kitchen lead</option><option>Restaurant manager</option></select></label>
          </div>
          <label className={styles.formField}><span>Access</span><select className={styles.formSelect} value={access} onChange={(event) => setAccess(event.target.value)}><option>Orders only</option><option>Orders and menu</option><option>Full workspace access</option></select></label>
          <div className={styles.formActions}><button className={styles.primary} type="submit">Send invitation</button></div>
        </form>
      ) : (
        <div className={styles.formActions}><button className={styles.primary} type="button" onClick={() => setShowInvite(true)}>Invite staff member</button></div>
      )}
    </section>
  );
}

function SalesManager({ restaurant }: { restaurant: PartnerRestaurant }) {
  const [orders, setOrders] = useState<PartnerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    void partnerApiService
      .orders()
      .then((value) => {
        if (active) setOrders(value);
      })
      .catch((error) => {
        if (active) setMessage(error instanceof Error ? error.message : "Sales data is unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  const completedOrders = useMemo(
    () => orders.filter((order) => order.status === "DELIVERED"),
    [orders],
  );
  const totalSales = completedOrders.reduce((total, order) => total + order.totals.finalTotalMinor, 0);
  const averageOrder = completedOrders.length ? totalSales / completedOrders.length : 0;
  const topSellingItem = useMemo(() => {
    const counts = new Map<string, number>();
    completedOrders.flatMap((order) => order.items).forEach((item) => {
      counts.set(item.name, (counts.get(item.name) ?? 0) + item.quantity);
    });
    return [...counts.entries()].sort((left, right) => right[1] - left[1])[0]?.[0] ?? "—";
  }, [completedOrders]);
  const trend = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      return date;
    });
    return days.map((date) => ({
      label: date.toLocaleDateString(undefined, { weekday: "short" }),
      value: completedOrders
        .filter((order) => {
          const placed = new Date(order.placedAt);
          return placed.toDateString() === date.toDateString();
        })
        .reduce((total, order) => total + order.totals.finalTotalMinor, 0),
    }));
  }, [completedOrders]);
  return (
    <section className={`${styles.panel} ${styles.financePanel}`} aria-labelledby="sales-title">
      <header>
        <span className={styles.eyebrow}>FINANCE</span>
        <h2 id="sales-title">Sales Overview</h2>
        <p className={styles.notice}>
          Track your restaurant's sales performance and trends.
        </p>
      </header>
      {message ? <p className={styles.error} role="alert">{message}</p> : null}
      <div className={styles.metricsGrid}>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Total Sales</span>
          <strong className={styles.metricValue}>{loading ? "—" : formatCartMoney(totalSales)}</strong>
          <small className={styles.metricDetail}>Delivered orders</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Orders Completed</span>
          <strong className={styles.metricValue}>{loading ? "—" : completedOrders.length}</strong>
          <small className={styles.metricDetail}>From order history</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Average Order Value</span>
          <strong className={styles.metricValue}>{loading ? "—" : formatCartMoney(averageOrder)}</strong>
          <small className={styles.metricDetail}>Per delivered order</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Top Selling Item</span>
          <strong className={styles.metricValue}>{loading ? "—" : topSellingItem}</strong>
          <small className={styles.metricDetail}>From delivered orders</small>
        </article>
      </div>
      <div className={styles.financeCharts}>
        <TrendChart title="Sales trend" values={trend.map((day) => day.value)} labels={trend.map((day) => day.label)} />
        <section className={styles.insightCard} aria-label="Sales insight">
          <span className={styles.eyebrow}>AT A GLANCE</span>
          <h3>{completedOrders.length ? "Keep the momentum going" : "Your trend will appear here"}</h3>
          <p>
            {completedOrders.length
              ? "Use the daily view to spot your strongest service windows."
              : "Complete delivered orders to unlock daily sales growth and fall signals."}
          </p>
          <div className={styles.trendLegend}>
            <span><i className={styles.trendDotPositive} /> Growth</span>
            <span><i className={styles.trendDotNegative} /> Dip</span>
          </div>
        </section>
      </div>
      <div className={styles.formActions}>
        <Link className={styles.secondary} href="/partner/orders">
          View Order History
        </Link>
      </div>
    </section>
  );
}

function EarningsManager({ restaurant }: { restaurant: PartnerRestaurant }) {
  const ordersQuery = usePartnerOrders();
  const sharedDemoOrder = useSharedDemoOrder(restaurant);
  const apiDeliveredOrders = (ordersQuery.data ?? []).filter((order) => order.status === "DELIVERED");
  const sharedDeliveredOrder = sharedDemoOrder?.status === "DELIVERED" ? sharedDemoOrder : null;
  const deliveredOrders = [
    ...apiDeliveredOrders,
    ...(sharedDeliveredOrder && !apiDeliveredOrders.some((order) => order.id === sharedDeliveredOrder.id)
      ? [sharedDeliveredOrder]
      : []),
  ];
  const grossSalesMinor = deliveredOrders.length
    ? deliveredOrders.reduce((total, order) => total + order.totals.finalTotalMinor, 0)
    : demoPartnerOrder.totals.finalTotalMinor;
  const platformFeesMinor = deliveredOrders.length
    ? deliveredOrders.reduce((total, order) => total + order.totals.platformFeeMinor, 0)
    : demoPartnerOrder.totals.platformFeeMinor;
  const netMinor = Math.max(0, grossSalesMinor - platformFeesMinor);
  const format = (minor: number) => formatCartMoney(minor);

  return (
    <section className={`${styles.panel} ${styles.financePanel}`} aria-labelledby="earnings-title">
      <header>
        <span className={styles.eyebrow}>FINANCE</span>
        <h2 id="earnings-title">Earnings & Payouts</h2>
        <p className={styles.notice}>
          View completed-order earnings and settlement readiness. Payout execution remains disabled until the platform enables settlements.
        </p>
      </header>
      <div className={styles.metricsGrid}>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Pending Payout</span>
          <strong className={styles.metricValue}>{format(netMinor)}</strong>
          <small className={styles.metricDetail}>{deliveredOrders.length ? `${deliveredOrders.length} delivered orders` : "Demo order preview"}</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Last Payout</span>
          <strong className={styles.metricValue}>Not paid</strong>
          <small className={styles.metricDetail}>Payouts are disabled</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Total Earned</span>
          <strong className={styles.metricValue}>{format(netMinor)}</strong>
          <small className={styles.metricDetail}>Reported after platform fees</small>
        </article>
        <article className={styles.metricCard}>
          <span className={styles.metricLabel}>Next Payout</span>
          <strong className={styles.metricValue}>Disabled</strong>
          <small className={styles.metricDetail}>No payout schedule</small>
        </article>
      </div>
      <div className={styles.earningsGrid}>
        <section className={styles.earningsCard}>
          <span className={styles.eyebrow}>SETTLEMENT OVERVIEW</span>
          <h3>Simple, transparent payouts</h3>
          <p>Delivered order earnings are reconciled before each scheduled settlement.</p>
          <div className={styles.earningsRows}>
            <div><span>Gross sales</span><strong>{format(grossSalesMinor)}</strong></div>
            <div><span>Platform fees</span><strong>−{format(platformFeesMinor)}</strong></div>
            <div><span>Adjustments</span><strong>{format(0)}</strong></div>
            <div className={styles.earningsTotal}><span>Reported earnings</span><strong>{format(netMinor)}</strong></div>
          </div>
        </section>
        <section className={styles.earningsCard}>
          <span className={styles.eyebrow}>PAYOUT STATUS</span>
          <h3>Next settlement</h3>
          <div className={styles.payoutStatus}><span className={styles.statusDot} /> Payouts disabled</div>
          <p>Completed delivery and restaurant earnings update from the shared order state. No payout transfer is created.</p>
          <Link className={styles.secondary} href="/partner/orders">View completed orders</Link>
        </section>
      </div>
      <div className={styles.formActions}>
        <Link className={styles.secondary} href="/partner/earnings/history">
          View Payout History
        </Link>
      </div>
    </section>
  );
}

function TrendChart({
  title,
  values,
  labels,
}: {
  title: string;
  values: number[];
  labels: string[];
}) {
  const max = Math.max(...values, 1);
  const points = values
    .map((value, index) => {
      const x = values.length === 1 ? 50 : (index / (values.length - 1)) * 100;
      const y = 88 - (value / max) * 68;
      return `${x},${y}`;
    })
    .join(" ");
  const area = values.length ? `0,88 ${points} 100,88` : "0,88 100,88";
  return (
    <section className={styles.chartCard} aria-label={title}>
      <div className={styles.chartHeading}>
        <div>
          <span className={styles.eyebrow}>LAST 7 DAYS</span>
          <h3>{title}</h3>
        </div>
        <span className={styles.chartCaption}>Daily sales</span>
      </div>
      <svg className={styles.trendChart} viewBox="0 0 100 100" role="img" aria-label={`${title} line chart`} preserveAspectRatio="none">
        <path className={styles.chartGridLine} d="M0 20H100M0 54H100M0 88H100" />
        <polygon className={styles.chartArea} points={area} />
        <polyline className={styles.chartLine} points={points || "0,88 100,88"} />
      </svg>
      <div className={styles.chartLabels}>
        {labels.map((label) => <span key={label}>{label}</span>)}
      </div>
    </section>
  );
}

function DocumentsManager({ restaurant }: { restaurant: PartnerRestaurant }) {
  return (
    <section className={styles.panel} aria-labelledby="documents-title">
      <header>
        <span className={styles.eyebrow}>COMPLIANCE</span>
        <h2 id="documents-title">Documents & Records</h2>
        <p className={styles.notice}>
          Upload and manage your restaurant's compliance documents.
        </p>
      </header>
      <div className={styles.list}>
        <div className={styles.emptyState}>
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
            <polyline points="10 9 9 9 8 9" />
          </svg>
          <h3>No documents uploaded</h3>
          <p>Upload your business licenses, permits, and certificates.</p>
        </div>
      </div>
      <div className={styles.formActions}>
        <button className={styles.primary} type="button" disabled>
          Upload Document (Coming Soon)
        </button>
      </div>
    </section>
  );
}

function ComplianceManager({ restaurant }: { restaurant: PartnerRestaurant }) {
  const status = restaurant.approvalStatus;
  const isApproved = status === "APPROVED";
  const isRejected = status === "REJECTED";
  const isSubmitted = status === "SUBMITTED" || status === "UNDER_REVIEW";
  const statusTitle = isApproved
    ? "Your restaurant is approved"
    : isRejected
      ? "Action needed before approval"
      : isSubmitted
        ? "Your application is under review"
        : "Complete your application";
  const statusDescription = isApproved
    ? "Your restaurant can operate on the platform. Keep your public details and documents up to date."
    : isRejected
      ? "Review the feedback, update the requested details, and submit your application again."
      : isSubmitted
        ? "The Platform Admin team is reviewing your application. You will see the decision here when it is ready."
        : "Add your business details and required documents, then submit them for Platform Admin review.";
  const nextAction = isApproved ? "Update restaurant profile" : isRejected ? "Fix and resubmit" : "Continue onboarding";
  const nextHref = isApproved ? "/partner/profile" : "/partner/onboarding";
  return (
    <section className={`${styles.panelWide} ${styles.compliancePanel}`} aria-labelledby="compliance-title">
      <header className={styles.complianceHeader}>
        <div>
          <span className={styles.eyebrow}>COMPLIANCE CENTER</span>
          <h2 id="compliance-title">Stay ready to operate.</h2>
          <p>See your approval status, understand the next step, and keep your restaurant information complete.</p>
        </div>
        <span className={`${styles.complianceBadge} ${isApproved ? styles.complianceBadgeGood : isRejected ? styles.complianceBadgeWarn : styles.complianceBadgeNeutral}`}>
          {status.replaceAll("_", " ")}
        </span>
      </header>

      <div className={`${styles.complianceStatus} ${isApproved ? styles.complianceStatusGood : isRejected ? styles.complianceStatusWarn : ""}`}>
        <span className={styles.complianceStatusIcon} aria-hidden="true">{isApproved ? "✓" : isRejected ? "!" : "i"}</span>
        <div>
          <p className={styles.eyebrow}>CURRENT STATUS</p>
          <h3>{statusTitle}</h3>
          <p>{statusDescription}</p>
        </div>
      </div>

      <div className={styles.complianceSteps}>
        <article className={styles.complianceStep}>
          <span className={styles.complianceStepNumber}>01</span>
          <div><h3>Business details</h3><p>Owner, location, and operating information.</p></div>
          <span className={styles.stepStateGood}>Ready</span>
        </article>
        <article className={styles.complianceStep}>
          <span className={styles.complianceStepNumber}>02</span>
          <div><h3>Documents</h3><p>Required proofs and payout information.</p></div>
          <span className={isApproved || isSubmitted ? styles.stepStateGood : styles.stepStateNeutral}>{isApproved || isSubmitted ? "Received" : "To do"}</span>
        </article>
        <article className={styles.complianceStep}>
          <span className={styles.complianceStepNumber}>03</span>
          <div><h3>Platform review</h3><p>Admin approval unlocks restaurant operations.</p></div>
          <span className={isApproved ? styles.stepStateGood : isRejected ? styles.stepStateWarn : styles.stepStateNeutral}>{isApproved ? "Complete" : isRejected ? "Action needed" : "Pending"}</span>
        </article>
      </div>

      <div className={styles.complianceActions}>
        <div><h3>Next step</h3><p>{isApproved ? "Review your public restaurant information." : "Complete the next required section to move your application forward."}</p></div>
        <div className={styles.quickActions}>
          <Link className={styles.primary} href={nextHref}>{nextAction}</Link>
          <Link className={styles.secondary} href="/partner/documents">View documents</Link>
        </div>
      </div>
    </section>
  );
}

function SettingsManager({ restaurant }: { restaurant: PartnerRestaurant }) {
  return (
    <section className={styles.panel} aria-labelledby="settings-title">
      <header>
        <span className={styles.eyebrow}>SETTINGS</span>
        <h2 id="settings-title">Restaurant Settings</h2>
        <p className={styles.notice}>
          Configure your restaurant's operational preferences and account settings.
        </p>
      </header>
      <form className={styles.form}>
        <div className={styles.formSection}>
          <h3 className={styles.formSectionTitle}>Notification Preferences</h3>
          <label className={styles.formField}>
            <span>Email Notifications</span>
            <select className={styles.formSelect} name="emailNotifications">
              <option value="all">All notifications</option>
              <option value="orders">Orders only</option>
              <option value="none">None</option>
            </select>
          </label>
          <label className={styles.formField}>
            <span>Push Notifications</span>
            <select className={styles.formSelect} name="pushNotifications">
              <option value="all">All notifications</option>
              <option value="orders">Orders only</option>
              <option value="none">None</option>
            </select>
          </label>
        </div>
        <div className={styles.formSection}>
          <h3 className={styles.formSectionTitle}>Privacy & Data</h3>
          <label className={styles.formField}>
            <span>Data Sharing</span>
            <select className={styles.formSelect} name="dataSharing">
              <option value="required">Required only</option>
              <option value="all">Allow all</option>
              <option value="none">None</option>
            </select>
          </label>
        </div>
<div className={styles.formActions}>
          <button className={styles.primary} type="submit">
            Save Settings
          </button>
        </div>
      </form>
    </section>
  );
}

function Placeholder({ title, body }: { title: string; body: string }) {
  return (
    <section className={styles.panel}>
      <p className={styles.eyebrow}>Scoped module</p>
      <h2>{title}</h2>
      <p>{body}</p>
    </section>
  );
}

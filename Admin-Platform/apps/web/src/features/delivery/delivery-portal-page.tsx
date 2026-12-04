"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { RealMap, type RealMapMarker } from "@/components/ui/real-map";
import { ArrowRightIcon, PlusIcon, StarIcon, WalletIcon } from "@/components/ui/icons";
import type { DeliveryLocation } from "@/types/order";
import { OperationsShell } from "@/features/operations/operations-foundation";
import {
  DeliveryApiError,
  type DeliveryAssignment,
  type DeliveryCustomerProfile,
  type DeliveryNotification,
  deliveryApiService,
} from "@/services/delivery-api-service";
import {
  positionToDeliveryLocation,
  type SentLocation,
  shouldSendDeliveryLocation,
  watchDeliveryLocation,
} from "@/services/delivery-location-tracker";
import {
  assignDemoGuestOrder,
  DEMO_GUEST_ORDER_UPDATED_EVENT,
  shareDemoDeliveryLocation,
  syncDemoGuestOrder,
  updateDemoDeliveryProgress,
} from "@/services/demo-guest-order-service";
import {
  deliveryOnboardingApiService,
  type DeliveryApplicationStatus,
} from "@/services/delivery-onboarding-api-service";
import { useAuthSession } from "@/state/auth-session";
import type { CustomerOrder } from "@/types/order";
import type { DeliveryReview } from "@/services/review-service";
import { reviewApiService } from "@/services/review-api-service";
import styles from "./delivery-portal.module.css";
import {
  useActiveDelivery,
  useDeliveryAssignmentAction,
  useDeliveryHistory,
  useDeliveryNotifications,
  useDeliveryProfile,
  useDeliveryRequests,
} from "./hooks/use-delivery-portal";

export type DeliverySection =
  | "dashboard"
  | "requests"
  | "active"
  | "location"
  | "history"
  | "reviews"
  | "earnings"
  | "profile"
  | "documents";

type LocationTrackingState =
  | "IDLE"
  | "REQUESTING"
  | "ACTIVE"
  | "DENIED"
  | "UNAVAILABLE"
  | "TIMEOUT"
  | "ERROR";

const locationStateMessage: Record<LocationTrackingState, string> = {
  IDLE: "Location sharing is off.",
  REQUESTING: "Waiting for browser location permission…",
  ACTIVE: "Recent device location is being shared for this delivery.",
  DENIED: "Location permission was denied. Enable it in browser settings to share your position.",
  UNAVAILABLE: "GPS location is unavailable on this device right now.",
  TIMEOUT: "The device did not return a location in time. Try again where GPS is available.",
  ERROR: "Location could not be shared. Check the connection and try again.",
};

const demoAssignments: {
  requests: DeliveryAssignment[];
  active: DeliveryAssignment;
  history: DeliveryAssignment[];
} = {
  requests: [
    {
      id: "demo-delivery-request-1",
      orderNumber: "DEMO-DEL-1001",
      status: "AVAILABLE",
      orderStatus: "READY_FOR_PICKUP",
      restaurant: {
        name: "Green Bowl Kitchen",
        area: "Indiranagar",
        pickupAddressLine1: "12 100 Feet Road",
        locality: "Indiranagar",
        city: "Bengaluru",
        phone: "+91 90000 10001",
      },
      dropoff: {
        recipientName: "Aarav Demo",
        phone: "+91 90000 10002",
        addressLine1: "24 5th Cross",
        locality: "Koramangala",
        city: "Bengaluru",
        state: "Karnataka",
        postalCode: "560034",
        instructions: "Call at the gate.",
      },
      items: [{ name: "Paneer millet bowl", quantity: 1 }],
      estimatedDeliveryMinutes: { min: 25, max: 35 },
      createdAt: "2026-10-14T08:30:00.000Z",
      updatedAt: "2026-10-14T08:30:00.000Z",
    },
  ],
  active: {
    id: "demo-delivery-assigned-demo-1001",
    orderNumber: "DEMO-1001",
    status: "ASSIGNED",
    orderStatus: "ASSIGNED",
    restaurant: {
      name: "Green Bowl Kitchen",
      area: "Indiranagar",
      pickupAddressLine1: "12 100 Feet Road",
      locality: "Indiranagar",
      city: "Bengaluru",
      phone: "+91 90000 10001",
    },
    dropoff: {
      recipientName: "Aarav Demo",
      phone: "+91 90000 10002",
      addressLine1: "24 5th Cross",
      locality: "Koramangala",
      city: "Bengaluru",
      state: "Karnataka",
      postalCode: "560034",
      instructions: "Call at the gate.",
    },
    items: [{ name: "Paneer millet bowl", quantity: 1 }],
    estimatedDeliveryMinutes: { min: 25, max: 35 },
    createdAt: "2026-10-14T08:30:00.000Z",
    updatedAt: "2026-10-14T08:45:00.000Z",
  },
  history: [
    {
      id: "demo-delivery-history-1",
      orderNumber: "DEMO-DEL-0999",
      status: "DELIVERED",
      orderStatus: "DELIVERED",
      restaurant: { name: "Browser Verified Kitchen", area: "Bengaluru" },
      dropoff: { locality: "HSR Layout", city: "Bengaluru", recipientName: "Demo Customer" },
      items: [{ name: "Browser special", quantity: 1 }],
      paidAmountMinor: 46900,
      estimatedDeliveryMinutes: { min: 20, max: 30 },
      createdAt: "2026-10-13T10:15:00.000Z",
      updatedAt: "2026-10-13T10:48:00.000Z",
    },
    {
      id: "demo-delivery-history-2",
      orderNumber: "DEMO-DEL-0998",
      status: "DELIVERED",
      orderStatus: "DELIVERED",
      restaurant: { name: "MOB Drinks & Bites", area: "Indiranagar" },
      dropoff: { locality: "Domlur", city: "Bengaluru", recipientName: "Nisha Demo" },
      items: [{ name: "Masala fries", quantity: 1 }, { name: "Cold coffee", quantity: 1 }],
      paidAmountMinor: 36400,
      estimatedDeliveryMinutes: { min: 18, max: 25 },
      createdAt: "2026-10-12T12:20:00.000Z",
      updatedAt: "2026-10-12T12:46:00.000Z",
    },
    {
      id: "demo-delivery-history-3",
      orderNumber: "DEMO-DEL-0997",
      status: "DELIVERED",
      orderStatus: "DELIVERED",
      restaurant: { name: "Regency Hotel Kitchen", area: "Koramangala" },
      dropoff: { locality: "HSR Layout", city: "Bengaluru", recipientName: "Kiran Demo" },
      items: [{ name: "Paneer bowl", quantity: 1 }],
      paidAmountMinor: 41000,
      estimatedDeliveryMinutes: { min: 22, max: 30 },
      createdAt: "2026-10-11T13:05:00.000Z",
      updatedAt: "2026-10-11T13:38:00.000Z",
    },
  ],
};

function Panel({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.panel}>
      <div className={styles.panelHead}>
        <div>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h2>{title}</h2>
        </div>
        <span className={styles.mono}>LIVE / AUTHENTICATED</span>
      </div>
      {children}
    </section>
  );
}

function NotificationPanel({ notifications }: { notifications: DeliveryNotification[] }) {
  if (!notifications.length) return null;
  const title = (notification: DeliveryNotification) =>
    notification.type === "ORDER_CANCELLED"
      ? `Order #${notification.orderNumber} was cancelled`
      : notification.type === "DELIVERY_PICKED_UP"
        ? `Pickup confirmed for #${notification.orderNumber}`
        : `New delivery assigned · #${notification.orderNumber}`;
  return (
    <section className={styles.notificationPanel} aria-label="Delivery notifications">
      <div className={styles.notificationPanelHead}>
        <div><p className={styles.eyebrow}>NOTIFICATIONS</p><h2>Delivery updates</h2></div>
        <span className={styles.mono}>LIVE / 5 SEC</span>
      </div>
      <div className={styles.notificationList}>
        {notifications.slice(0, 5).map((notification) => (
          <article className={`${styles.notificationItem} ${notification.type === "ORDER_CANCELLED" ? styles.notificationItemWarning : ""}`} key={notification.id}>
            <span className={styles.notificationDot} aria-hidden="true" />
            <div><strong>{title(notification)}</strong><p>{notification.restaurantName} · {new Date(notification.createdAt).toLocaleString()}</p></div>
          </article>
        ))}
      </div>
    </section>
  );
}

function AccessState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <main className={styles.gate}>
      <section aria-live="polite" className={styles.gateCard}>
        <p className={styles.eyebrow}>Private Delivery Partner platform</p>
        <h1>{title}</h1>
        <p>{body}</p>
        {action}
      </section>
    </main>
  );
}

function assignmentLabel(assignment: DeliveryAssignment) {
  return `${assignment.restaurant.name} → ${assignment.dropoff.locality ?? assignment.dropoff.city}`;
}

function DeliveryPartnerReviews({ isDemoSession, isDemoAccount }: { isDemoSession: boolean; isDemoAccount: boolean }) {
  const [reviews, setReviews] = useState<DeliveryReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [replyOpen, setReplyOpen] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const demoReview: DeliveryReview = {
    id: "demo-delivery-review",
    orderNumber: "DEMO-DEL-0999",
    restaurantId: "demo-restaurant",
    restaurantName: "Green Bowl Kitchen",
    restaurantRating: 5,
    deliveryPartnerId: "demo-delivery-partner-1",
    deliveryPartnerName: "Aarav Demo Rider",
    deliveryRating: 5,
    comment: "Friendly handoff and arrived right on time. Thank you!",
    partnerReply: null,
    partnerReplyAt: null,
    createdAt: "2026-10-14T10:48:00.000Z",
  };

  useEffect(() => {
    if (isDemoSession || isDemoAccount) {
      setReviews([demoReview]);
      setLoading(false);
      return;
    }
    void reviewApiService.listForDeliveryPartner()
      .then(setReviews)
      .catch((error) => setMessage(error instanceof Error ? error.message : "Reviews could not be loaded."))
      .finally(() => setLoading(false));
  }, [isDemoAccount, isDemoSession]);

  const submitReply = async (review: DeliveryReview) => {
    const reply = (drafts[review.id] ?? "").trim();
    if (!reply) {
      setMessage("Write a reply before publishing.");
      return;
    }
    setBusy(review.id);
    try {
      if (review.id === demoReview.id) {
        setReviews((items) => items.map((item) => item.id === review.id ? { ...item, partnerReply: reply, partnerReplyAt: new Date().toISOString() } : item));
        setMessage("Demo reply published in this preview.");
      } else {
        const updated = await reviewApiService.replyForDeliveryPartner(review.id, reply);
        setReviews((items) => items.map((item) => item.id === review.id ? updated : item));
        setMessage("Reply published for the customer.");
      }
      setReplyOpen(null);
      setDrafts((items) => ({ ...items, [review.id]: "" }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Reply could not be published.");
    } finally {
      setBusy(null);
    }
  };

  const average = reviews.length ? (reviews.reduce((sum, review) => sum + (review.deliveryRating ?? 0), 0) / reviews.length).toFixed(1) : "—";
  return (
    <OperationsShell description="Read what customers thought about your delivery and reply with care." eyebrow="DELIVERY / REVIEWS" modeLabel={isDemoSession || isDemoAccount ? "DEMO / PREVIEW" : "LIVE / AUTHENTICATED"} portal="delivery" title="Your delivery reviews.">
      <section className={styles.reviewHero} aria-labelledby="delivery-reviews-title">
        <div><p className={styles.eyebrow}>CUSTOMER FEEDBACK</p><h2 id="delivery-reviews-title">See the handoff through the customer&apos;s eyes.</h2><p>Review delivery ratings, read written feedback, and respond directly from your partner workspace.</p></div>
        <div className={styles.reviewScore}><span>Delivery rating</span><strong>{average}<small> / 5</small></strong><small>{reviews.length} customer reviews</small></div>
      </section>
      {message ? <p className={styles.note} role="status">{message}</p> : null}
      {loading ? <Panel eyebrow="CUSTOMER FEEDBACK" title="Loading reviews…"><p className={styles.note}>Fetching your latest delivery feedback.</p></Panel> : null}
      {!loading && !reviews.length ? <Panel eyebrow="CUSTOMER FEEDBACK" title="No reviews yet"><p className={styles.note}>Customer feedback will appear here after a completed delivery.</p></Panel> : null}
      <div className={styles.reviewList}>
        {reviews.map((review) => (
          <article className={styles.reviewCard} key={review.id}>
            <div className={styles.reviewCardHead}><div><strong>{review.restaurantName}</strong><span>Order #{review.orderNumber} · {review.deliveryPartnerName ?? "You"}</span></div><time dateTime={review.createdAt}>{new Date(review.createdAt).toLocaleDateString()}</time></div>
            <div className={styles.reviewRatings}><span>Delivery <b>{"★".repeat(review.deliveryRating ?? 0)}{"☆".repeat(5 - (review.deliveryRating ?? 0))}</b></span><span>Restaurant <b>{"★".repeat(review.restaurantRating)}{"☆".repeat(5 - review.restaurantRating)}</b></span></div>
            <p className={styles.reviewComment}>{review.comment || "No written feedback."}</p>
            {review.partnerReply ? <div className={styles.reviewReply}><strong>Your reply</strong><p>{review.partnerReply}</p><time>{review.partnerReplyAt ? new Date(review.partnerReplyAt).toLocaleDateString() : ""}</time></div> : <button className={styles.reviewReplyButton} type="button" onClick={() => setReplyOpen(replyOpen === review.id ? null : review.id)}>{replyOpen === review.id ? "Close reply" : "Reply to customer"}</button>}
            {replyOpen === review.id ? <div className={styles.reviewReplyComposer}><textarea aria-label={`Reply to ${review.restaurantName} review`} maxLength={500} placeholder="Thank the customer for their feedback…" value={drafts[review.id] ?? ""} onChange={(event) => setDrafts((items) => ({ ...items, [review.id]: event.target.value }))} /><div><span>{(drafts[review.id] ?? "").length}/500</span><button className={styles.primary} disabled={busy === review.id} onClick={() => void submitReply(review)} type="button">{busy === review.id ? "Publishing…" : "Publish reply"}</button></div></div> : null}
          </article>
        ))}
      </div>
    </OperationsShell>
  );
}

function assignmentFromDemoOrder(
  order: CustomerOrder,
  expectedPartnerId?: string,
): DeliveryAssignment | null {
  const delivery = order.demoDelivery;
  if (!delivery || (expectedPartnerId && delivery.deliveryPartnerId !== expectedPartnerId)) return null;
  return {
    id: delivery.assignmentId,
    orderNumber: order.orderNumber,
    status: delivery.status,
    orderStatus: order.status,
    restaurant: {
      name: order.merchant.name,
      area: order.merchant.area,
      pickupAddressLine1: `${order.merchant.area} restaurant pickup`,
      locality: order.merchant.area,
      city: order.deliveryAddress.city,
      phone: "+91 90000 10001",
    },
    dropoff: {
      recipientName: order.deliveryAddress.recipientName,
      phone: order.deliveryAddress.phone,
      addressLine1: order.deliveryAddress.addressLine1,
      addressLine2: order.deliveryAddress.addressLine2,
      locality: order.deliveryAddress.addressLine2 ?? order.deliveryAddress.city,
      city: order.deliveryAddress.city,
      state: order.deliveryAddress.state,
      postalCode: order.deliveryAddress.postalCode,
      instructions: order.deliveryInstructions,
    },
    items: order.items.map((item) => ({ name: item.name, quantity: item.quantity })),
    paidAmountMinor: order.totals.finalTotalMinor,
    estimatedDeliveryMinutes: { min: 25, max: 35 },
    createdAt: order.placedAt,
    updatedAt: delivery.location?.recordedAt ?? delivery.assignedAt,
  };
}

function AssignmentList({
  assignments,
  busy,
  onAction,
}: {
  assignments: DeliveryAssignment[];
  busy: string;
  onAction: (assignment: DeliveryAssignment, action: "accept" | "reject") => Promise<void>;
}) {
  if (!assignments.length)
    return <p className={styles.note}>No delivery requests are available.</p>;
  return (
    <div className={styles.requestList}>
      {assignments.map((assignment) => (
        <article className={styles.request} key={assignment.id}>
          <div>
            <span className={styles.requestOrder}>#{assignment.orderNumber}</span>
            <h3>{assignment.restaurant.name}</h3>
            <p>
              {assignment.restaurant.area} →{" "}
              {assignment.dropoff.locality ?? assignment.dropoff.city}
            </p>
            <small>
              {assignment.estimatedDeliveryMinutes
                ? `${assignment.estimatedDeliveryMinutes.min}–${assignment.estimatedDeliveryMinutes.max} min`
                : "Delivery estimate unavailable"}
            </small>
          </div>
          <div className={styles.requestMoney}>
            <strong>{assignment.status}</strong>
            <span>delivery request</span>
            <div>
              <button
                className={styles.secondary}
                disabled={Boolean(busy)}
                onClick={() => void onAction(assignment, "reject")}
                type="button"
              >
                Reject
              </button>
              <button
                className={styles.primary}
                disabled={Boolean(busy)}
                onClick={() => void onAction(assignment, "accept")}
                type="button"
              >
                {busy === assignment.id ? "Updating…" : "Accept"}
              </button>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function RouteProgress({ status }: { status: DeliveryAssignment["status"] }) {
  const steps: Array<[DeliveryAssignment["status"], string]> = [
    ["ASSIGNED", "Request accepted"],
    ["PICKED_UP", "Pickup confirmed"],
    ["OUT_FOR_DELIVERY", "Out for delivery"],
    ["DELIVERED", "Delivery complete"],
  ];
  const current = steps.findIndex(([value]) => value === status);
  return (
    <ol aria-label="Delivery progress" className={styles.progress}>
      {steps.map(([value, label], index) => (
        <li
          className={
            index === current
              ? styles.currentStep
              : index < current
                ? styles.completeStep
                : styles.upcomingStep
          }
          key={value}
        >
          <span>{index < current ? "✓" : index + 1}</span>
          <div>
            <strong>{label}</strong>
            <small>{value.replaceAll("_", " ")}</small>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function DeliveryPortalPage({ section }: { section: DeliverySection }) {
  const router = useRouter();
  const session = useAuthSession();
  const isDemoSession = session.status === "SIGNED_IN" && session.role === "DELIVERY_PARTNER" && !session.user;
  const shouldCheckApproval =
    session.status === "SIGNED_IN" && session.role === "DELIVERY_PARTNER" && !isDemoSession;
  const [approvalStatus, setApprovalStatus] = useState<DeliveryApplicationStatus | null>(null);
  const [approvalLoading, setApprovalLoading] = useState(shouldCheckApproval);
  const deliveryEnabled = shouldCheckApproval && approvalStatus === "APPROVED";
  const profileQuery = useDeliveryProfile(deliveryEnabled);
  const requestsQuery = useDeliveryRequests(deliveryEnabled);
  const activeQuery = useActiveDelivery(deliveryEnabled);
  const historyQuery = useDeliveryHistory(deliveryEnabled);
  const notificationsQuery = useDeliveryNotifications(deliveryEnabled);
  const actionMutation = useDeliveryAssignmentAction();
  const [sharedDemoOrder, setSharedDemoOrder] = useState<CustomerOrder | null>(null);
  const [demoRequests, setDemoRequests] = useState(demoAssignments.requests);
  const [demoActive, setDemoActive] = useState<DeliveryAssignment | null>(demoAssignments.active);
  const [demoHistory, setDemoHistory] = useState(demoAssignments.history);
  const [customerRatings, setCustomerRatings] = useState<Record<string, number>>({});
  const [customerReviewMessages, setCustomerReviewMessages] = useState<Record<string, string>>({});
  const [customerProfile, setCustomerProfile] = useState<DeliveryCustomerProfile | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const isDemoAccount =
    session.user?.email?.toLowerCase() === "demo@gmail.com" ||
    profileQuery.data?.email?.toLowerCase() === "demo@gmail.com";
  // The documented demo account can preview seeded deliveries even before a
  // real approval record exists; all other accounts remain approval-gated.
  const canReceiveOrders = isDemoSession || isDemoAccount || approvalStatus === "APPROVED";
  const deliveryPartnerId = isDemoSession ? "demo-delivery-partner-1" : profileQuery.data?.id;
  const sharedAssignment = canReceiveOrders && sharedDemoOrder
    ? assignmentFromDemoOrder(sharedDemoOrder, deliveryPartnerId)
    : null;
  const sharedRequest =
    canReceiveOrders &&
    (sharedDemoOrder?.status === "READY_FOR_PICKUP" || sharedDemoOrder?.status === "ASSIGNED") && !sharedDemoOrder.demoDelivery
      ? {
          id: `demo-delivery-request-${sharedDemoOrder.id}`,
          orderNumber: sharedDemoOrder.orderNumber,
          status: "AVAILABLE" as const,
          orderStatus: sharedDemoOrder.status,
          restaurant: {
            name: sharedDemoOrder.merchant.name,
            area: sharedDemoOrder.merchant.area,
            pickupAddressLine1: `${sharedDemoOrder.merchant.area} restaurant pickup`,
            locality: sharedDemoOrder.merchant.area,
            city: sharedDemoOrder.deliveryAddress.city,
          },
          dropoff: {
            recipientName: sharedDemoOrder.deliveryAddress.recipientName,
            phone: sharedDemoOrder.deliveryAddress.phone,
            addressLine1: sharedDemoOrder.deliveryAddress.addressLine1,
            locality: sharedDemoOrder.deliveryAddress.addressLine2 ?? sharedDemoOrder.deliveryAddress.city,
            city: sharedDemoOrder.deliveryAddress.city,
            state: sharedDemoOrder.deliveryAddress.state,
            postalCode: sharedDemoOrder.deliveryAddress.postalCode,
            instructions: sharedDemoOrder.deliveryInstructions,
          },
          items: sharedDemoOrder.items.map((item) => ({ name: item.name, quantity: item.quantity })),
          estimatedDeliveryMinutes: { min: 25, max: 35 },
          createdAt: sharedDemoOrder.placedAt,
          updatedAt: sharedDemoOrder.placedAt,
        }
      : null;
  const usesSharedDemoWorkflow = Boolean(sharedAssignment || sharedRequest);
  const loading =
    deliveryEnabled &&
    (profileQuery.isLoading || requestsQuery.isLoading || activeQuery.isLoading || historyQuery.isLoading);
  const hasLiveAssignments = Boolean(
    requestsQuery.data?.length || activeQuery.data || historyQuery.data?.length,
  );
  const hasSharedDemoOrder = Boolean(sharedDemoOrder);
  // A newly registered delivery partner should be able to explore a complete
  // workspace before the delivery service has created their first assignment.
  const isSeededDemo =
    isDemoSession || isDemoAccount || (deliveryEnabled && !loading && (!hasLiveAssignments || hasSharedDemoOrder));
  const modeLabel = isDemoSession
    ? "DEMO / LOCAL PREVIEW"
    : isSeededDemo
      ? "DEMO / SEEDED PREVIEW"
      : "LIVE / AUTHENTICATED";
  // A restaurant-ready demo order is deliberately visible to every signed-in
  // delivery workspace. The first partner to accept becomes the courier on
  // the customer and restaurant copies of this exact order.
  const requests = isSeededDemo
    ? demoRequests
    : canReceiveOrders && sharedDemoOrder
      ? sharedRequest ? [sharedRequest] : []
      : requestsQuery.data ?? [];
  const completedSharedAssignment =
    sharedAssignment?.status === "DELIVERED" ? sharedAssignment : null;
  const active = canReceiveOrders
    ? completedSharedAssignment
      ? null
      : sharedAssignment ?? (isSeededDemo ? demoActive : activeQuery.data ?? null)
    : null;
  useEffect(() => {
    if (!active) { setCustomerProfile(null); return; }
    if (isSeededDemo) { setCustomerProfile({ id: "demo-customer", displayName: "Demo Customer", status: "ACTIVE", memberSince: "2026-01-10T00:00:00.000Z", reviewCount: 2, averageRating: 4.5, reviews: [{ rating: 5, comment: "Friendly and clear delivery instructions.", authorRole: "MERCHANT", createdAt: "2026-10-14T00:00:00.000Z" }, { rating: 4, comment: "Easy handoff.", authorRole: "DELIVERY_PARTNER", createdAt: "2026-10-12T00:00:00.000Z" }] }); return; }
    void deliveryApiService.customerProfile(active.id).then(setCustomerProfile).catch(() => setCustomerProfile(null));
  }, [active?.id, isSeededDemo]);
  const history = canReceiveOrders && isSeededDemo
    ? [
        ...(completedSharedAssignment ? [completedSharedAssignment] : []),
        ...demoHistory.filter((assignment) => assignment.id !== completedSharedAssignment?.id),
      ]
    : historyQuery.data ?? [];
  const completedEarningsMinor = history.reduce(
    (total, assignment) => total + (assignment.paidAmountMinor ?? 0),
    0,
  );
  const latestCompleted = history[0] ?? null;
  const formatEarnings = (minor: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(minor / 100);
  const [routeLocation, setRouteLocation] = useState<DeliveryLocation | null>(null);
  const busy = actionMutation.isPending ? actionMutation.variables?.assignmentId ?? "" : "";
  const [message, setMessage] = useState("");
  const [locationState, setLocationState] = useState<LocationTrackingState>("IDLE");
  const locationStopRef = useRef<(() => void) | null>(null);
  const lastSentLocationRef = useRef<SentLocation | null>(null);

  const queryError = profileQuery.error ?? requestsQuery.error ?? activeQuery.error ?? historyQuery.error;
  const notifications = notificationsQuery.data ?? [];

  useEffect(() => {
    if (!shouldCheckApproval) {
      setApprovalStatus(null);
      setApprovalLoading(false);
      return;
    }

    let current = true;
    const loadApproval = async (showLoading: boolean) => {
      if (showLoading) setApprovalLoading(true);
      try {
        const next = await deliveryOnboardingApiService.mine();
        if (current) setApprovalStatus(next.application?.approvalStatus ?? "DRAFT");
      } catch {
        if (current) setApprovalStatus("DRAFT");
      } finally {
        if (current && showLoading) setApprovalLoading(false);
      }
    };

    void loadApproval(true);
    const refresh = window.setInterval(() => void loadApproval(false), 15_000);
    return () => {
      current = false;
      window.clearInterval(refresh);
    };
  }, [shouldCheckApproval]);

  useEffect(() => {
    if (session.status !== "SIGNED_IN" || session.role !== "DELIVERY_PARTNER") {
      setSharedDemoOrder(null);
      return;
    }
    const sync = () => void syncDemoGuestOrder().then((order) => setSharedDemoOrder(order ?? null));
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(DEMO_GUEST_ORDER_UPDATED_EVENT, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(DEMO_GUEST_ORDER_UPDATED_EVENT, sync);
    };
  }, [isDemoSession, session.role, session.status]);

  useEffect(() => {
    if (section !== "location" || !active) {
      setRouteLocation(null);
      return;
    }
    let cancelled = false;
    const loadRouteLocation = async () => {
      if (usesSharedDemoWorkflow || isSeededDemo) {
        const sharedLocation = sharedDemoOrder?.demoDelivery?.location;
        setRouteLocation({
          latitude: sharedLocation?.latitude ?? 12.9716,
          longitude: sharedLocation?.longitude ?? 77.5946,
          accuracy: sharedLocation?.accuracy ?? 18,
          recordedAt: sharedLocation?.recordedAt ?? new Date().toISOString(),
          freshness: sharedLocation?.freshness ?? "LIVE",
        });
        return;
      }
      try {
        const next = await deliveryApiService.location(active.id);
        if (!cancelled) setRouteLocation(next);
      } catch {
        if (!cancelled) setRouteLocation({ freshness: "UNAVAILABLE", recordedAt: null });
      }
    };
    void loadRouteLocation();
    const interval = globalThis.setInterval(() => void loadRouteLocation(), 15_000);
    return () => {
      cancelled = true;
      globalThis.clearInterval(interval);
    };
  }, [active, isSeededDemo, section, sharedDemoOrder, usesSharedDemoWorkflow]);

  const stopLocationTracking = useCallback(() => {
    locationStopRef.current?.();
    locationStopRef.current = null;
    lastSentLocationRef.current = null;
    setLocationState("IDLE");
  }, []);

  const load = useCallback(async () => {
    setMessage("");
    if (usesSharedDemoWorkflow || isSeededDemo) {
      setDemoRequests(demoAssignments.requests);
      setDemoActive(demoAssignments.active);
      setDemoHistory(demoAssignments.history);
      return;
    }
    await Promise.all([requestsQuery.refetch(), activeQuery.refetch(), historyQuery.refetch()]);
  }, [activeQuery, historyQuery, isSeededDemo, requestsQuery, usesSharedDemoWorkflow]);

  useEffect(() => {
    if (isSeededDemo || usesSharedDemoWorkflow) {
      setMessage("");
      return;
    }
    if (!queryError) return;
    setMessage(
      queryError instanceof DeliveryApiError
        ? queryError.message
        : "The Delivery Partner workspace is temporarily unavailable.",
    );
  }, [isSeededDemo, queryError, usesSharedDemoWorkflow]);

  useEffect(() => () => locationStopRef.current?.(), []);

  useEffect(() => {
    if (!active || !["PICKED_UP", "OUT_FOR_DELIVERY"].includes(active.status)) {
      stopLocationTracking();
    }
  }, [active, stopLocationTracking]);

  function startLocationTracking() {
    if (!active || !["PICKED_UP", "OUT_FOR_DELIVERY"].includes(active.status)) return;
    if (isSeededDemo || usesSharedDemoWorkflow) {
      shareDemoDeliveryLocation(active.orderNumber);
      setLocationState("ACTIVE");
      setMessage("Demo live location shared with the customer and restaurant.");
      return;
    }
    if (!globalThis.isSecureContext || !navigator.geolocation) {
      setLocationState("UNAVAILABLE");
      return;
    }
    locationStopRef.current?.();
    setLocationState("REQUESTING");
    const assignmentId = active.id;
    locationStopRef.current = watchDeliveryLocation(
      navigator.geolocation,
      (position) => {
        const now = Date.now();
        const point = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        if (!shouldSendDeliveryLocation(lastSentLocationRef.current, point, now)) return;
        void deliveryApiService
          .updateLocation(assignmentId, positionToDeliveryLocation(position))
          .then(() => {
            lastSentLocationRef.current = { ...point, sentAt: now };
            setLocationState("ACTIVE");
          })
          .catch(() => setLocationState("ERROR"));
      },
      setLocationState,
    );
  }

  async function requestAction(assignment: DeliveryAssignment, action: "accept" | "reject") {
    setMessage("");
    if (isSeededDemo || usesSharedDemoWorkflow) {
      if (sharedDemoOrder?.orderNumber === assignment.orderNumber) {
        if (action === "accept") {
          assignDemoGuestOrder(assignment.orderNumber, {
            deliveryPartnerId: deliveryPartnerId ?? "demo-delivery-partner-1",
            displayName:
              profileQuery.data?.displayName ?? session.user?.displayName ?? "Aarav Demo Rider",
          });
          setMessage("Delivery accepted. The restaurant and customer have been updated.");
          router.push("/delivery/active");
        }
        return;
      }
      setDemoRequests((current) => current.filter((item) => item.id !== assignment.id));
      if (action === "accept") setDemoActive({ ...assignment, status: "ASSIGNED", orderStatus: "ASSIGNED" });
      setMessage(action === "accept" ? "Demo delivery accepted." : "Demo request dismissed.");
      if (action === "accept") router.push("/delivery/active");
      return;
    }
    try {
      await actionMutation.mutateAsync({ assignmentId: assignment.id, action });
      if (action === "accept") router.push("/delivery/active");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "The delivery request could not be updated.",
      );
    }
  }

  async function advance(action: "confirm-pickup" | "start-delivery" | "complete") {
    if (!active) return;
    setMessage("");
    if (isSeededDemo || usesSharedDemoWorkflow) {
      if (sharedDemoOrder?.orderNumber === active.orderNumber) {
        const nextStatus = action === "confirm-pickup" ? "PICKED_UP" : action === "start-delivery" ? "OUT_FOR_DELIVERY" : "DELIVERED";
        updateDemoDeliveryProgress(active.orderNumber, nextStatus);
        setMessage(
          action === "complete"
            ? "Delivery completed. The restaurant and customer have been updated."
            : "Delivery status updated for the restaurant and customer.",
        );
        if (action === "complete") stopLocationTracking();
        return;
      }
      if (action === "complete") {
        setDemoHistory((current) => [{ ...active, status: "DELIVERED", orderStatus: "DELIVERED" }, ...current]);
        setDemoActive(null);
      } else {
        const nextStatus = action === "confirm-pickup" ? "PICKED_UP" : "OUT_FOR_DELIVERY";
        setDemoActive({ ...active, status: nextStatus, orderStatus: nextStatus });
      }
      setMessage("Demo delivery updated locally.");
      if (action === "complete") stopLocationTracking();
      return;
    }
    try {
      await actionMutation.mutateAsync({ assignmentId: active.id, action });
      if (action === "complete") stopLocationTracking();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The delivery could not be updated.");
    }
  }

  if (session.status === "LOADING" || approvalLoading || loading)
    return (
      <AccessState
        body="Verifying identity and assignment scope."
        title="Checking delivery access…"
      />
    );
  if (session.status === "SIGNED_OUT")
    return (
      <AccessState
        action={<Link href="/login?role=delivery">Sign in</Link>}
        body="A verified Delivery Partner account is required."
        title="Delivery Partner sign-in required"
      />
    );
  if (session.role && session.role !== "DELIVERY_PARTNER")
    return (
      <AccessState
        action={<Link href="/login?role=delivery">Switch account</Link>}
        body="This workspace is restricted to verified Delivery Partner accounts."
        title="Delivery Partner access required"
      />
    );
  if (shouldCheckApproval && approvalStatus !== "APPROVED" && section !== "dashboard")
    return (
      <AccessState
        action={<Link href="/delivery">Open dashboard</Link>}
        body="Delivery requests, active deliveries, route details, history, and earnings unlock after Platform Admin approves your application."
        title={approvalStatus === "REJECTED" ? "Application needs changes" : "Application under review"}
      />
    );
  if (message && !requests.length && !active && !history.length)
    return (
      <AccessState
        action={
          <button onClick={() => void load()} type="button">
            Retry
          </button>
        }
        body={message}
        title="Delivery access unavailable"
      />
    );

  if (section === "requests")
    return (
      <OperationsShell
        description="Only the minimum route information needed to accept work is shown before assignment."
        eyebrow="DELIVERY / REQUESTS"
        modeLabel={modeLabel}
        portal="delivery"
        title="Choose the next delivery."
      >
        {isSeededDemo ? <p className={styles.note}>Sample delivery activity is shown until your first live assignment arrives.</p> : null}
        <NotificationPanel notifications={notifications} />
        {message ? (
          <p className={styles.note} role="alert">
            {message}
          </p>
        ) : null}
        {active ? (
          <Panel eyebrow={`ASSIGNED DELIVERY · #${active.orderNumber}`} title="A restaurant assigned you a delivery">
            <div className={styles.activeBanner}>
              <div>
                <strong>{assignmentLabel(active)}</strong>
                <p>
                  {active.status.replaceAll("_", " ")} · {active.dropoff.addressLine1}, {active.dropoff.locality}
                </p>
              </div>
              <Link href="/delivery/active">Open active delivery →</Link>
            </div>
          </Panel>
        ) : null}
        <Panel eyebrow="INCOMING REQUESTS" title={`${requests.length} available`}>
          <AssignmentList assignments={requests} busy={busy} onAction={requestAction} />
        </Panel>
      </OperationsShell>
    );

  if (section === "active")
    return (
      <OperationsShell
        description="Status actions follow the server-controlled pickup-to-delivery sequence."
        eyebrow="DELIVERY / ACTIVE"
        modeLabel={modeLabel}
        portal="delivery"
        title="Move this delivery forward."
      >
        {isSeededDemo ? <p className={styles.note}>Sample delivery activity is shown until your first live assignment arrives.</p> : null}
        <NotificationPanel notifications={notifications} />
        {message ? (
          <p className={styles.note} role="alert">
            {message}
          </p>
        ) : null}
        {!active ? (
          <Panel eyebrow="CURRENT DELIVERY" title="No active delivery">
            <p className={styles.note}>Accept an available request to begin.</p>
            <Link className={styles.textLink} href="/delivery/requests">
              View requests →
            </Link>
          </Panel>
        ) : (
          <div className={styles.activeGrid}>
            {customerProfile ? (
              <Panel eyebrow="CUSTOMER PROFILE" title={customerProfile.displayName}>
                <div className={styles.customerProfileSummary}>
                  <div className={styles.customerProfileAvatar} aria-hidden="true">
                    {customerProfile.displayName.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <strong>Trusted customer</strong>
                    <span>
                      Account {customerProfile.status.toLowerCase()} · Member since {new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" }).format(new Date(customerProfile.memberSince))}
                    </span>
                  </div>
                  <div className={styles.customerProfileRating}>
                    <strong>{customerProfile.averageRating?.toFixed(1) ?? "—"}</strong>
                    <span>average rating</span>
                  </div>
                </div>
                <div className={styles.customerReviewHeading}>
                  <strong>Partner feedback</strong>
                  <span>{customerProfile.reviewCount} reviews</span>
                </div>
                <div className={styles.customerReviewList}>
                  {customerProfile.reviews.slice(0, 3).map((review, index) => (
                    <article className={styles.customerReview} key={`${review.createdAt}-${index}`}>
                      <div>
                        <strong>{review.rating}/5</strong>
                        <span>{review.authorRole === "DELIVERY_PARTNER" ? "Delivery partner" : "Restaurant partner"}</span>
                      </div>
                      <p>{review.comment || "No written feedback."}</p>
                    </article>
                  ))}
                </div>
              </Panel>
            ) : null}
            <Panel
              eyebrow={`CURRENT DELIVERY · #${active.orderNumber}`}
              title={assignmentLabel(active)}
            >
              <div className={styles.routeMeta}>
                <p>
                  <span>Pickup</span>
                  <strong>{active.restaurant.name}</strong>
                  <small>
                    {active.restaurant.pickupAddressLine1}, {active.restaurant.locality}
                  </small>
                </p>
                <p>
                  <span>Drop-off</span>
                  <strong>{active.dropoff.recipientName}</strong>
                  <small>
                    {active.dropoff.addressLine1}, {active.dropoff.locality}, {active.dropoff.city}
                  </small>
                </p>
              </div>
              <p className={styles.note}>Customer contact: {active.dropoff.phone}</p>
              <p className={styles.note}>
                Instructions: {active.dropoff.instructions || "No special instructions"}
              </p>
              <div className={styles.locationControl}>
                <div>
                  <strong>Device location</strong>
                  <p aria-live="polite" role="status">
                    {active.status === "ASSIGNED"
                      ? "Location sharing becomes available after pickup is confirmed."
                      : locationStateMessage[locationState]}
                  </p>
                  <small>
                    Shared only for this active delivery. Updates are throttled and stop when the
                    delivery is completed.
                  </small>
                </div>
                {["PICKED_UP", "OUT_FOR_DELIVERY"].includes(active.status) ? (
                  locationStopRef.current ? (
                    <button onClick={stopLocationTracking} type="button">
                      Stop sharing
                    </button>
                  ) : (
                    <button onClick={startLocationTracking} type="button">
                      Share live location
                    </button>
                  )
                ) : null}
              </div>
              {active.status === "ASSIGNED" ? (
                <button
                  className={styles.primaryAction}
                  disabled={Boolean(busy)}
                  onClick={() => void advance("confirm-pickup")}
                  type="button"
                >
                  Confirm pickup
                </button>
              ) : null}
              {active.status === "PICKED_UP" ? (
                <button
                  className={styles.primaryAction}
                  disabled={Boolean(busy)}
                  onClick={() => void advance("start-delivery")}
                  type="button"
                >
                  Start delivery
                </button>
              ) : null}
              {active.status === "OUT_FOR_DELIVERY" ? (
                <button
                  className={styles.primaryAction}
                  disabled={Boolean(busy)}
                  onClick={() => void advance("complete")}
                  type="button"
                >
                  Complete delivery
                </button>
              ) : null}
            </Panel>
            <Panel eyebrow="DELIVERY PROGRESS" title={active.status.replaceAll("_", " ")}>
              <RouteProgress status={active.status} />
            </Panel>
          </div>
        )}
      </OperationsShell>
    );

  if (section === "location") {
    const coordinates = routeLocation && typeof routeLocation.latitude === "number" && typeof routeLocation.longitude === "number"
      ? { latitude: routeLocation.latitude, longitude: routeLocation.longitude }
      : null;
    const markers: RealMapMarker[] = coordinates
      ? [
          { id: active?.id ?? "courier", kind: "COURIER", label: "Your current location", coordinate: coordinates },
          ...(isSeededDemo
            ? [
                { id: "demo-pickup", kind: "RESTAURANT" as const, label: `Pickup · ${active?.restaurant.name ?? "Restaurant"}`, coordinate: { latitude: 12.9352, longitude: 77.6245 }, isDemo: true },
                { id: "demo-dropoff", kind: "CUSTOMER" as const, label: `Drop-off · ${active?.dropoff.recipientName ?? "Customer"}`, coordinate: { latitude: 12.9784, longitude: 77.6408 }, isDemo: true },
              ]
            : []),
        ]
      : [];
    const route = isSeededDemo
      ? { coordinates: [[12.9352, 77.6245], [12.9716, 77.5946], [12.9784, 77.6408]] as Array<[number, number]> }
      : undefined;
    return (
      <OperationsShell
        description="See your current position and the pickup and drop-off points for the active delivery."
        eyebrow="DELIVERY / ROUTE"
        modeLabel={modeLabel}
        portal="delivery"
        title="Route & location."
      >
        {!active ? (
          <Panel eyebrow="CURRENT ROUTE" title="No active delivery">
            <p className={styles.note}>Accept a delivery request to see pickup, drop-off, and live route details.</p>
            <Link className={styles.textLink} href="/delivery/requests">View requests →</Link>
          </Panel>
        ) : (
          <div className={styles.activeGrid}>
            <Panel eyebrow={`ACTIVE DELIVERY · #${active.orderNumber}`} title={assignmentLabel(active)}>
              <div className={styles.routeMeta}>
                <p><span>Pickup point</span><strong>{active.restaurant.name}</strong><small>{active.restaurant.pickupAddressLine1}, {active.restaurant.locality}, {active.restaurant.city}</small></p>
                <p><span>Drop-off point</span><strong>{active.dropoff.recipientName}</strong><small>{active.dropoff.addressLine1}, {active.dropoff.locality}, {active.dropoff.city}</small></p>
              </div>
              <div className={styles.locationControl}>
                <div><strong>Location sharing</strong><p>{routeLocation?.freshness === "LIVE" ? "Your current position is visible to the customer and restaurant." : "Share live location from Active Delivery to update this route."}</p></div>
                <Link className={styles.textLink} href="/delivery/active">Open active delivery →</Link>
              </div>
            </Panel>
            <Panel eyebrow="LIVE POSITION" title={routeLocation?.freshness === "LIVE" ? "Location shared" : "Waiting for location"}>
              <div className="delivery-route-map">
                <RealMap center={coordinates ?? undefined} label="Your current delivery route location" markers={markers} route={route} />
              </div>
              <p className={styles.note} aria-live="polite">
                {coordinates ? `Current position: ${coordinates.latitude.toFixed(5)}, ${coordinates.longitude.toFixed(5)} · updated ${routeLocation?.recordedAt ? new Date(routeLocation.recordedAt).toLocaleTimeString() : "now"}.` : "No current coordinates have been shared yet."}
              </p>
            </Panel>
          </div>
        )}
      </OperationsShell>
    );
  }

  if (section === "history")
    return (
      <OperationsShell
        description="A delivery partner can see only deliveries completed by that account."
        eyebrow="DELIVERY / HISTORY"
        modeLabel={modeLabel}
        portal="delivery"
        title="Your completed deliveries."
      >
        <Panel eyebrow="COMPLETED DELIVERIES" title={`${history.length} completed`}>
          <div className={styles.historyList}>
            {history.map((assignment) => (
              <div className={styles.historyRow} key={assignment.id}>
                <div className={styles.historyParty}>
                  <span>Order #{assignment.orderNumber}</span>
                  <strong>{assignment.restaurant.name}</strong>
                  <small>Pickup · {assignment.restaurant.area}</small>
                </div>
                <div className={styles.historyParty}>
                  <span>Customer</span>
                  <strong>{assignment.dropoff.recipientName ?? "Customer"}</strong>
                  <small>{assignment.dropoff.addressLine1 ?? assignment.dropoff.locality ?? assignment.dropoff.city}</small>
                </div>
                <div className={styles.historyAmount}>
                  <span>Paid amount</span>
                  <strong>
                    {assignment.paidAmountMinor == null
                      ? "—"
                      : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(assignment.paidAmountMinor / 100)}
                  </strong>
                </div>
                <em>{assignment.status}</em>
                {assignment.status === "DELIVERED" ? <div className="delivery-history-review"><span>Rate customer</span><div className="confirmation-review__stars">{[1, 2, 3, 4, 5].map((value) => <button aria-label={`${value} star${value === 1 ? "" : "s"}`} className={value <= (customerRatings[assignment.id] ?? 0) ? "is-selected" : ""} key={value} onClick={() => setCustomerRatings((current) => ({ ...current, [assignment.id]: value }))} type="button">★</button>)}</div><button className={styles.secondary} disabled={!customerRatings[assignment.id] || Boolean(customerReviewMessages[assignment.id])} onClick={async () => { try { await deliveryApiService.submitCustomerReview(assignment.id, { rating: customerRatings[assignment.id]! }); setCustomerReviewMessages((current) => ({ ...current, [assignment.id]: "Review submitted" })); } catch (error) { setCustomerReviewMessages((current) => ({ ...current, [assignment.id]: error instanceof Error ? error.message : "Review failed" })); } }} type="button">Submit</button>{customerReviewMessages[assignment.id] ? <small>{customerReviewMessages[assignment.id]}</small> : null}</div> : null}
              </div>
            ))}
            {!history.length ? <p className={styles.note}>No completed deliveries yet.</p> : null}
          </div>
        </Panel>
      </OperationsShell>
    );

  if (section === "earnings")
    return (
      <OperationsShell
        description="Track completed delivery earnings. Delivery-partner payouts are not handled in this workspace."
        eyebrow="DELIVERY / EARNINGS"
        modeLabel={isSeededDemo ? modeLabel : "FOUNDATION / READ ONLY"}
        portal="delivery"
        title="Know what you have earned."
      >
        {isSeededDemo ? (
          <>
            <div className={styles.metrics} aria-label="Earnings summary">
              <article><span>Today</span><strong>{latestCompleted ? formatEarnings(latestCompleted.paidAmountMinor ?? 0) : "₹0"}</strong><small>{latestCompleted ? "Latest completed delivery" : "No completed deliveries"}</small></article>
              <article><span>This week</span><strong>{formatEarnings(completedEarningsMinor)}</strong><small>{history.length} completed deliveries</small></article>
              <article><span>Completed total</span><strong>{formatEarnings(completedEarningsMinor)}</strong><small>{history.length} completed deliveries</small></article>
            </div>
            <div className={styles.activeGrid}>
              <Panel eyebrow="DELIVERY EARNINGS" title="Completed delivery totals">
                <div className={styles.detailList}>
                  <p><span>Completed deliveries</span><strong>{history.length}</strong></p>
                  <p><span>Delivery earnings</span><strong>{formatEarnings(completedEarningsMinor)}</strong></p>
                  <p><span>Partner payout</span><strong>Not applicable</strong></p>
                </div>
              </Panel>
              <Panel eyebrow="RECENT ACTIVITY" title="Latest delivery">
                <div className={styles.detailList}>
                  <p><span>Order</span><strong>{latestCompleted ? `#${latestCompleted.orderNumber}` : "—"}</strong></p>
                  <p><span>Restaurant</span><strong>{latestCompleted?.restaurant.name ?? "—"}</strong></p>
                  <p><span>Status</span><strong className={styles.green}>{latestCompleted?.status ?? "—"}</strong></p>
                  <p><span>Earned</span><strong>{latestCompleted ? formatEarnings(latestCompleted.paidAmountMinor ?? 0) : "₹0"}</strong></p>
                </div>
              </Panel>
            </div>
            <p className={styles.note}>Demo dashboard · delivery earnings are shown for reporting only. No payout account or payout transfer is created.</p>
          </>
        ) : (
          <Panel eyebrow="DELIVERY EARNINGS" title="Earnings are not connected yet">
            <p className={styles.note}>Completed delivery totals will appear here for reporting. Delivery-partner payouts are not handled by this workspace.</p>
          </Panel>
        )}
      </OperationsShell>
    );

  if (section === "reviews")
    return <DeliveryPartnerReviews isDemoAccount={isDemoAccount} isDemoSession={isDemoSession} />;

  if (section === "profile")
    return (
      <OperationsShell
        description="Review the account details used to receive delivery assignments."
        eyebrow="DELIVERY / PROFILE"
        modeLabel={modeLabel}
        portal="delivery"
        title="Your delivery profile."
      >
        <div className={styles.activeGrid}>
          <Panel eyebrow="ACCOUNT DETAILS" title={profileQuery.data?.displayName ?? session.user?.displayName ?? "Delivery Partner"}>
            <div className={styles.detailList}>
              <p><span>Partner ID</span><strong className={styles.partnerId}>{profileQuery.data?.id ?? "Connecting…"}</strong></p>
              <p><span>Email</span><strong>{profileQuery.data?.email ?? session.user?.email ?? "Not available"}</strong></p>
              <p><span>Account status</span><strong className={styles.green}>{profileQuery.data?.status ?? "Verified"}</strong></p>
              <p><span>Role</span><strong>{profileQuery.data?.role === "DELIVERY_PARTNER" ? "Delivery partner" : "Connecting…"}</strong></p>
              <p><span>Preferred area</span><strong>Bengaluru</strong></p>
              {isSeededDemo ? <p><span>Partner rating</span><strong>4.8 ★ · 38 deliveries</strong></p> : null}
            </div>
          </Panel>
          <Panel eyebrow="AVAILABILITY" title="Ready for work">
            <div className={styles.availability}>
              <span className={styles.onlineDot} />
              <div>
                <strong>{active ? "Working on an active delivery" : "Available for requests"}</strong>
                <small>
                  {active
                    ? `Order #${active.orderNumber} is connected to your Active delivery workspace.`
                    : "New restaurant assignments will appear in your Requests workspace automatically."}
                </small>
              </div>
            </div>
            <p className={styles.note}>
              Live account connection active. Requests, active deliveries, restaurant tracking, and
              admin monitoring refresh from the same Partner ID.
            </p>
          </Panel>
        </div>
        {isDemoSession ? (
          <p className={styles.note}>
            Sign in with the delivery-partner account to connect this profile to live assignments.
          </p>
        ) : null}
      </OperationsShell>
    );

  if (section === "documents")
    return (
      <OperationsShell
        description="Keep the documents required for delivery partner verification in one place."
        eyebrow="DELIVERY / DOCUMENTS"
        modeLabel={isSeededDemo ? modeLabel : "FOUNDATION / READ ONLY"}
        portal="delivery"
        title="Your verification documents."
      >
        <Panel eyebrow="DOCUMENT CHECKLIST" title="Document uploads are coming next">
          <div className={styles.detailList}>
            <p><span>Identity verification</span><strong>{isSeededDemo ? "Verified · Demo" : "Pending connection"}</strong></p>
            <p><span>Vehicle documents</span><strong>{isSeededDemo ? "Verified · Bike" : "Pending connection"}</strong></p>
            <p><span>Bank details</span><strong>{isSeededDemo ? "Payout profile ready" : "Pending connection"}</strong></p>
          </div>
          <p className={styles.note}>{isSeededDemo ? "Demo documents are shown to preview the partner workflow. Production uploads remain account-scoped." : "No documents are fabricated or stored by this preview."}</p>
        </Panel>
      </OperationsShell>
    );

  return (
    <OperationsShell
      description="A field-first workspace backed by the authoritative delivery assignment lifecycle."
      eyebrow="DELIVERY / TODAY"
      modeLabel={modeLabel}
      portal="delivery"
      title="Stay ready for the next handoff."
    >
      <NotificationPanel notifications={notifications} />
      <section className={styles.courierHero} aria-label="Courier overview">
        <div className={styles.courierHeroCopy}>
          <p className={styles.eyebrow}>GOOD MORNING, {((profileQuery.data?.displayName ?? session.user?.displayName ?? "PARTNER").split(" ")[0] ?? "PARTNER").toUpperCase()}</p>
          <h2>Ready to deliver?</h2>
          <p>Go online to receive nearby orders and make every handoff count.</p>
          <button
            className={`${styles.onlineToggle} ${isOnline && canReceiveOrders ? styles.onlineToggleOn : ""}`}
            disabled={!canReceiveOrders}
            onClick={() => setIsOnline((current) => !current)}
            type="button"
            aria-pressed={isOnline}
          >
            <span className={styles.toggleTrack}><span /></span>
            {!canReceiveOrders ? "Approval required" : isOnline ? "You are online" : "Go online"}
          </button>
        </div>
        <div className={styles.courierHeroStats}>
          {canReceiveOrders ? (
            <>
              <div><span>Partner rating</span><strong>4.8 <b>★</b></strong><small>Based on 38 deliveries</small></div>
              <div><span>Today&apos;s goal</span><strong>{history.length + (active ? 1 : 0)} <small>/ 5</small></strong><small>Deliveries completed</small></div>
            </>
          ) : (
            <div className={styles.pendingHeroStat}><span>Account status</span><strong>Under review</strong><small>Rating and delivery metrics unlock after approval</small></div>
          )}
        </div>
      </section>
      {isSeededDemo ? <p className={styles.note}>Sample delivery activity is shown until your first live assignment arrives.</p> : null}
      {shouldCheckApproval && approvalStatus !== "APPROVED" ? (
        <Panel
          eyebrow="DELIVERY PARTNER APPLICATION"
          title={approvalStatus === "REJECTED" ? "Application needs changes" : "Awaiting Platform Admin approval"}
        >
          <p className={styles.note}>
            {approvalStatus === "REJECTED"
              ? "Update your driver details and resubmit the application before accepting delivery work."
              : "Your dashboard is ready. Delivery requests, active orders, history, and earnings will unlock as soon as Platform Admin approves your application."}
          </p>
          <Link className={styles.textLink} href="/delivery/onboarding">
            Open application →
          </Link>
        </Panel>
      ) : null}
      <div className={styles.metrics} aria-label="Delivery summary">
        <article>
          <span>Available deliveries</span>
          <strong>{requests.length}</strong>
          <small>Eligible requests for this account</small>
        </article>
        <article>
          <span>Active delivery</span>
          <strong>{active ? "1" : "0"}</strong>
          <small>{active ? active.status.replaceAll("_", " ") : "No delivery in progress"}</small>
        </article>
        <article>
          <span>Completed deliveries</span>
          <strong>{history.length}</strong>
          <small>Confirmed by the delivery service</small>
        </article>
        <article>
          <span>Completed earnings</span>
          <strong>{isSeededDemo ? formatEarnings(completedEarningsMinor) : "—"}</strong>
          <small>{isSeededDemo ? "Reporting total · no payout" : "Available after deliveries are completed"}</small>
          <Link className={styles.textLink} href="/delivery/earnings">View earnings →</Link>
        </article>
      </div>
      <div className={styles.quickActions} aria-label="Quick actions">
        <Link href="/delivery/requests"><span className={styles.quickIcon}><PlusIcon width={21} height={21} /></span><span><strong>Find deliveries</strong><small>See nearby requests</small></span><b><ArrowRightIcon width={18} height={18} /></b></Link>
        <Link href="/delivery/earnings"><span className={styles.quickIcon}><WalletIcon width={21} height={21} /></span><span><strong>View earnings</strong><small>Review completed totals</small></span><b><ArrowRightIcon width={18} height={18} /></b></Link>
        <Link href="/delivery/profile"><span className={styles.quickIcon}><StarIcon width={21} height={21} /></span><span><strong>Profile & rating</strong><small>Keep details up to date</small></span><b><ArrowRightIcon width={18} height={18} /></b></Link>
      </div>
      {active ? (
        <div className={styles.activeBanner}>
          <div>
            <span className={styles.eyebrow}>ACTIVE DELIVERY · #{active.orderNumber}</span>
            <h2>{assignmentLabel(active)}</h2>
            <p>Current status: {active.status.replaceAll("_", " ")}</p>
          </div>
          <Link href="/delivery/active">Open active delivery →</Link>
        </div>
      ) : null}
      {canReceiveOrders ? (
        <Panel eyebrow="01 / REQUESTS" title={`${requests.length} delivery requests`}>
          <AssignmentList assignments={requests.slice(0, 2)} busy={busy} onAction={requestAction} />
          <Link className={styles.textLink} href="/delivery/requests">
            View all requests →
          </Link>
        </Panel>
      ) : null}
    </OperationsShell>
  );
}

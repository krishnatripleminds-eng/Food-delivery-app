"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { RealMap, type RealMapMarker } from "@/components/ui/real-map";
import { publicConfig } from "@/config/public-config";
import { getDemoGuestOrder } from "@/services/demo-guest-order-service";
import {
  type AdminDeliveryPartner,
  type AdminDeliveryFinance,
  deliveryMonitoringApiService,
  type MerchantDeliveryTracking as MerchantDeliveryTrackingData,
  type NearbyDeliveryPartner,
} from "@/services/delivery-monitoring-api-service";
import styles from "./delivery-monitoring.module.css";

const POLL_MS = 15_000;

export function shouldShowDeliveryMapDemo(input: {
  appEnv: string;
  enabled: boolean;
  dataLoaded: boolean;
  hasLiveRecords: boolean;
  hasError: boolean;
}) {
  return (
    input.appEnv !== "production" &&
    input.enabled &&
    input.dataLoaded &&
    !input.hasLiveRecords &&
    !input.hasError
  );
}

function formatTime(value: string | null) {
  if (!value) return "No recorded update";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Time unavailable" : date.toLocaleString();
}

function stateLabel(state: string) {
  return state.replaceAll("_", " ");
}

function formatMinor(value: number | null, currency = "INR") {
  if (value === null) return "Not recorded";
  return new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(value / 100);
}

function FreshnessBadge({ freshness }: { freshness: "LIVE" | "STALE" | "UNAVAILABLE" }) {
  return <span className={`${styles.badge} ${styles[`badge${freshness}`]}`}>{freshness}</span>;
}

function isCoordinate(value: {
  latitude?: number | null;
  longitude?: number | null;
}): value is { latitude: number; longitude: number } {
  const { latitude, longitude } = value;
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

function formatDistance(value: number | null, target: "customer destination" | "restaurant") {
  return value === null ? `Location not shared yet · distance from ${target} unavailable` : `${value.toFixed(2)} km from ${target}`;
}

function demoNearbyPartners(): NearbyDeliveryPartner[] {
  const now = new Date().toISOString();
  return [
    { deliveryPartnerId: "demo-delivery-partner-1", displayName: "Aarav Demo Rider", vehicleNumber: "KA 01 AB 2486", distanceKm: 1.8, latitude: 12.9716, longitude: 77.5946, recordedAt: now, freshness: "LIVE", eligible: true, activeAssignment: null },
    { deliveryPartnerId: "demo-delivery-partner-2", displayName: "Mira Demo Rider", vehicleNumber: "KA 03 MN 7314", distanceKm: 2.6, latitude: 12.9784, longitude: 77.6408, recordedAt: now, freshness: "LIVE", eligible: true, activeAssignment: null },
    { deliveryPartnerId: "demo-delivery-partner-3", displayName: "Kabir Demo Rider", vehicleNumber: "KA 05 QR 9021", distanceKm: 4.2, latitude: 12.9352, longitude: 77.6245, recordedAt: now, freshness: "LIVE", eligible: true, activeAssignment: null },
    { deliveryPartnerId: "e4388eaa-c555-49b3-9a17-4fe7374c3e41", displayName: "Jeswin Demo Rider", vehicleNumber: "KA 09 EJ 4388", distanceKm: 3.1, latitude: 12.9658, longitude: 77.6381, recordedAt: now, freshness: "LIVE", eligible: true, activeAssignment: null },
  ];
}

export function NearbyDeliveryPartners({ restaurantId, orderReference, onAssign }: { restaurantId: string; orderReference?: string; onAssign?: (deliveryPartnerId: string) => Promise<void> }) {
  const [records, setRecords] = useState<NearbyDeliveryPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [orderReferenceInput, setOrderReferenceInput] = useState(orderReference ?? "");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [assigningId, setAssigningId] = useState<string | null>(null);
  const [assignedId, setAssignedId] = useState<string | null>(null);
  const [demoFallback, setDemoFallback] = useState(false);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      // Shared demo orders are intentionally local (their restaurant IDs are
      // slugs rather than persisted UUIDs), so do not send them to the
      // authenticated monitoring endpoint. Keep the same demo courier pool
      // available from every restaurant/order entry point.
      const isDemoOrderReference = orderReferenceInput.trim().toUpperCase().startsWith("DEMO-GUEST-");
      if (restaurantId === "demo-restaurant" || isDemoOrderReference) {
        const sharedOrder = isDemoOrderReference ? getDemoGuestOrder() : null;
        const assignedPartner = sharedOrder?.orderNumber === orderReferenceInput.trim()
          ? sharedOrder.demoDelivery
          : null;
        const demoRecords = demoNearbyPartners();
        const assigned = assignedPartner
          ? demoRecords.find((record) => record.deliveryPartnerId === assignedPartner.deliveryPartnerId)
          : null;
        const syncedRecords = assignedPartner && assigned
          ? [
              {
                ...assigned,
                displayName: assignedPartner.displayName,
                eligible: false,
                activeAssignment: {
                  id: assignedPartner.assignmentId,
                  orderNumber: sharedOrder!.orderNumber,
                  status: assignedPartner.status,
                },
              },
              ...demoRecords.filter((record) => record.deliveryPartnerId !== assignedPartner.deliveryPartnerId),
            ]
          : demoRecords;
        setRecords(syncedRecords);
        setDemoFallback(false);
        setSelectedId((current) => assignedPartner?.deliveryPartnerId ?? current ?? syncedRecords[0]?.deliveryPartnerId ?? null);
        setError(null);
        setLoading(false);
        return;
      }
      const next = await deliveryMonitoringApiService.nearby(restaurantId, 25, orderReferenceInput.trim() || undefined);
      setRecords(next);
      setDemoFallback(false);
      setSelectedId((current) => current ?? next[0]?.deliveryPartnerId ?? null);
      setError(null);
    } catch (reason) {
      // The local/demo workspace can be opened before the delivery schema or
      // merchant token is available. Keep the workflow usable while making the
      // source of the fallback explicit instead of showing a raw 500 page.
      if (publicConfig.appEnv !== "production") {
        setRecords(demoNearbyPartners());
        setDemoFallback(true);
        setError(null);
        setSelectedId((current) => current ?? "demo-delivery-partner-1");
      } else {
        setError(reason instanceof Error ? reason.message : "Nearby partners could not be loaded.");
      }
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [orderReferenceInput, restaurantId]);

  useEffect(() => {
    setLoading(true);
    void load();
    const interval = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(interval);
  }, [load]);

  const markers = useMemo<RealMapMarker[]>(
    () =>
      records.filter((record) => `${record.displayName ?? ""} ${record.deliveryPartnerId} ${record.activeAssignment?.orderNumber ?? ""}`.toLowerCase().includes(query.toLowerCase())).filter((record): record is NearbyDeliveryPartner & { latitude: number; longitude: number } => isCoordinate(record)).map((record) => ({
        id: record.deliveryPartnerId,
        kind: "COURIER",
        label: `${record.displayName ?? "Delivery partner"} · ${record.freshness.toLowerCase()}`,
        coordinate: { latitude: record.latitude, longitude: record.longitude },
      })),
    [query, records],
  );
  const filtered = records.filter((record) =>
    `${record.displayName ?? ""} ${record.deliveryPartnerId} ${record.activeAssignment?.orderNumber ?? ""}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const selected = filtered.find((record) => record.deliveryPartnerId === selectedId) ?? filtered[0] ?? null;
  const detailsPartner = records.find((record) => record.deliveryPartnerId === detailsId) ?? null;

  function assignDelivery(record: NearbyDeliveryPartner) {
    if (!record.eligible || assigningId || assignedId) return;

    if (!onAssign && !orderReferenceInput.trim()) {
      setError("Enter a customer order number before assigning a delivery partner.");
      return;
    }

    setAssigningId(record.deliveryPartnerId);
    const assign = onAssign
      ? onAssign(record.deliveryPartnerId)
      : Promise.resolve();

    void assign
      .then(() => {
        setAssignedId(record.deliveryPartnerId);
        setRecords((current) =>
          current.map((item) =>
            item.deliveryPartnerId === record.deliveryPartnerId
              ? {
                  ...item,
                  eligible: false,
                  activeAssignment: {
                    id: `demo-assignment-${orderReferenceInput || "order"}`,
                    orderNumber: orderReferenceInput || "DEMO-1001",
                    status: "ASSIGNED",
                  },
                }
              : item,
          ),
        );
      })
      .catch((reason) => {
        setError(reason instanceof Error ? reason.message : "The delivery partner could not be assigned.");
      })
      .finally(() => setAssigningId(null));
  }

  return (
    <section className={styles.workspace} aria-labelledby="nearby-partners-title">
      <header className={styles.sectionHeader}>
        <div>
          <p className={styles.eyebrow}>FULFILLMENT COVERAGE</p>
          <h2 id="nearby-partners-title">Nearby delivery partners</h2>
          <p>
            Find nearby couriers using live location freshness and assignment state. Add an order
            number to also check proximity to its customer destination.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            className={styles.findPartners}
            type="button"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? "Finding partners…" : records.length ? "Refresh partners" : "Find delivery partner"}
          </button>
          <Link className={styles.assignPartner} href="/partner/orders">
            Assign from order queue
          </Link>
        </div>
      </header>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {demoFallback ? (
        <p className={styles.demoNotice} role="status">
          DEMO DATA — Live delivery coverage is unavailable right now, so these courier locations are illustrative.
        </p>
      ) : null}
      <div className={styles.destinationLookup}>
        <label htmlFor="delivery-order-reference">Customer order (optional)</label>
        <input
          id="delivery-order-reference"
          value={orderReferenceInput}
          onChange={(event) => setOrderReferenceInput(event.target.value)}
          placeholder="Enter order number to sync destination"
        />
        <small>{orderReferenceInput.trim() ? "Results will use the customer's saved coordinates when available." : "Without an order, results are measured from the restaurant location."}</small>
      </div>
      <label className={styles.search}>
        Search nearby partners
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, partner ID, or order reference"
        />
      </label>
      {!error && loading && !records.length ? (
        <p className={styles.state}>Loading partner locations…</p>
      ) : null}
      {!error && !loading && !records.length ? (
        <p className={styles.state}>
          No persisted partner locations are available for this restaurant.
        </p>
      ) : null}
      {!error ? (
        <div className={styles.monitorGrid}>
          <div className={styles.mapFrame}>
            <RealMap markers={markers} label="Nearby delivery partner map" zoom={13} />
            {!markers.length ? (
              <p className={styles.mapNotice}>
                {loading ? "Waiting for courier locations…" : "No valid courier coordinates yet."}
              </p>
            ) : null}
          </div>
          <div className={styles.recordList}>
            {filtered.length ? filtered.map((record) => (
              <article
                aria-label={`View details for ${record.displayName ?? "delivery partner"}`}
                className={`${styles.adminRow} ${selected?.deliveryPartnerId === record.deliveryPartnerId ? styles.adminRowSelected : ""}`}
                key={record.deliveryPartnerId}
                onClick={() => {
                  setSelectedId(record.deliveryPartnerId);
                  setDetailsId(record.deliveryPartnerId);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelectedId(record.deliveryPartnerId);
                    setDetailsId(record.deliveryPartnerId);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <div className={styles.recordTop}>
                  <div>
                    <strong>{record.displayName ?? "Delivery partner"}</strong>
                    <small className={styles.partnerId}>
                      Partner ID: <code>{record.deliveryPartnerId}</code>
                    </small>
                    <small>{formatDistance(record.distanceKm, orderReferenceInput.trim() ? "customer destination" : "restaurant")}</small>
                  </div>
                  <FreshnessBadge freshness={record.freshness} />
                </div>
                <p className={styles.recordMeta}>Last update: {formatTime(record.recordedAt)}</p>
                <p className={styles.recordMeta}>
                  {record.activeAssignment
                    ? `Assigned to ${record.activeAssignment.orderNumber} · ${stateLabel(record.activeAssignment.status)}`
                    : "No active assignment recorded"}
                </p>
                <span className={styles.signal}>
                  {record.eligible
                    ? "Available to assign · fresh location"
                    : record.activeAssignment
                      ? "Currently assigned · not available"
                      : record.freshness === "UNAVAILABLE"
                        ? "Location not shared yet · unavailable for assignment"
                        : "Location is stale · verify before assigning"}
                </span>
              </article>
            )) : (
              <div className={styles.emptyList}>
                <strong>{loading ? "Finding nearby partners" : query ? "No matching partners" : "No courier locations yet"}</strong>
                <p>{loading ? "The live map will update as location data arrives." : query ? "Try a different name, partner ID, or order reference." : "Use Find delivery partner to refresh availability."}</p>
              </div>
            )}
          </div>
        </div>
      ) : null}
      {detailsPartner ? (
        <div className={styles.partnerDialogBackdrop} onMouseDown={() => setDetailsId(null)}>
          <section
            aria-describedby="delivery-partner-details-description"
            aria-labelledby="delivery-partner-details-title"
            aria-modal="true"
            className={styles.partnerDialog}
            onMouseDown={(event) => event.stopPropagation()}
            role="dialog"
          >
            <header className={styles.partnerDialogHeader}>
              <div>
                <p className={styles.eyebrow}>DELIVERY PARTNER DETAILS</p>
                <h3 id="delivery-partner-details-title">{detailsPartner.displayName ?? "Delivery partner"}</h3>
                <p id="delivery-partner-details-description">Review availability before assigning this delivery.</p>
              </div>
              <button aria-label="Close delivery partner details" className={styles.closeDialog} onClick={() => setDetailsId(null)} type="button">
                ×
              </button>
            </header>
            <dl className={styles.partnerDetails}>
              <div><dt>Partner ID</dt><dd><code>{detailsPartner.deliveryPartnerId}</code></dd></div>
              <div><dt>Vehicle number</dt><dd><code>{detailsPartner.vehicleNumber ?? "Not provided"}</code></dd></div>
              <div><dt>Distance</dt><dd>{formatDistance(detailsPartner.distanceKm, orderReferenceInput.trim() ? "customer destination" : "restaurant")}</dd></div>
              <div><dt>Location update</dt><dd>{formatTime(detailsPartner.recordedAt)}</dd></div>
              <div><dt>Location status</dt><dd><FreshnessBadge freshness={detailsPartner.freshness} /></dd></div>
              <div><dt>Current work</dt><dd>{detailsPartner.activeAssignment ? `${detailsPartner.activeAssignment.orderNumber} · ${stateLabel(detailsPartner.activeAssignment.status)}` : "No active assignment"}</dd></div>
            </dl>
            <footer className={styles.partnerDialogActions}>
              <button className={styles.cancelAction} onClick={() => setDetailsId(null)} type="button">Cancel</button>
              <button
                className={styles.assignDelivery}
                disabled={!detailsPartner.eligible || Boolean(assigningId) || Boolean(assignedId)}
                onClick={() => assignDelivery(detailsPartner)}
                type="button"
              >
                {assignedId === detailsPartner.deliveryPartnerId
                  ? "Delivery assigned"
                  : assigningId === detailsPartner.deliveryPartnerId
                    ? "Assigning delivery…"
                    : detailsPartner.eligible
                      ? "Assign delivery"
                      : "Not available"}
              </button>
            </footer>
          </section>
        </div>
      ) : null}
    </section>
  );
}

export function MerchantDeliveryTracking({ orderId }: { orderId: string }) {
  const [tracking, setTracking] = useState<MerchantDeliveryTrackingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [locationNotice, setLocationNotice] = useState("");
  const previousRecordedAt = useRef<string | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const next = await deliveryMonitoringApiService.tracking(orderId);
      const recordedAt = next.location.recordedAt;
      if (recordedAt && recordedAt !== previousRecordedAt.current) {
        const hasCoordinates = typeof next.location.latitude === "number" && typeof next.location.longitude === "number";
        setLocationNotice(
          hasCoordinates
            ? `Courier location updated · ${next.location.latitude!.toFixed(5)}, ${next.location.longitude!.toFixed(5)}`
            : "Courier location sharing is now active.",
        );
        previousRecordedAt.current = recordedAt;
      }
      setTracking(next);
      setError(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Delivery tracking could not be loaded.");
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    setLoading(true);
    void load();
    const interval = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(interval);
  }, [load]);

  if (loading && !tracking)
    return (
      <section className={styles.workspace}>
        <p className={styles.state}>Loading delivery tracking…</p>
      </section>
    );
  if (error)
    return (
      <section className={styles.workspace}>
        <p className={styles.error} role="alert">
          {error}
        </p>
      </section>
    );
  if (!tracking) return null;

  const location = isCoordinate(tracking.location) ? tracking.location : null;
  const hasLocation = location !== null;
  const markers: RealMapMarker[] = location
    ? [
        {
          id: tracking.assignment?.deliveryPartnerId ?? tracking.orderNumber,
          kind: "COURIER",
          label: `${tracking.assignment?.displayName ?? "Assigned courier"} · ${tracking.location.freshness.toLowerCase()}`,
          coordinate: { latitude: location.latitude, longitude: location.longitude },
        },
      ]
    : [];

  return (
    <section className={styles.workspace} aria-labelledby="delivery-tracking-title">
      <header className={styles.sectionHeader}>
        <div>
          <p className={styles.eyebrow}>LIVE FULFILLMENT VIEW</p>
          <h2 id="delivery-tracking-title">Courier tracking</h2>
          <p>
            Order {tracking.orderNumber} · {stateLabel(tracking.orderStatus)}
          </p>
          <small className={styles.syncNote}>Synced from the delivery partner’s shared location.</small>
        </div>
        <FreshnessBadge freshness={tracking.location.freshness} />
      </header>
      {locationNotice ? (
        <p className={styles.liveNotice} role="status">
          {locationNotice}
        </p>
      ) : null}
      <div className={styles.trackingGrid}>
        <div className={styles.mapFrame}>
          <RealMap markers={markers} label="Assigned courier map" zoom={14} />
          {!hasLocation ? (
            <p className={styles.mapNotice}>
              No coordinates are currently available. This does not prove the courier is offline.
            </p>
          ) : null}
        </div>
        <div className={styles.detailPanel}>
          <dl>
            <div>
              <dt>Assignment</dt>
              <dd>
                {tracking.assignment ? stateLabel(tracking.assignment.status) : "Not assigned"}
              </dd>
            </div>
            <div>
              <dt>Courier</dt>
              <dd>{tracking.assignment?.displayName ?? "Not assigned"}</dd>
            </div>
            <div>
              <dt>Last update</dt>
              <dd>{formatTime(tracking.location.recordedAt)}</dd>
            </div>
            <div>
              <dt>Coordinates</dt>
              <dd>
                {hasLocation
                  ? `${location.latitude.toFixed(5)}, ${location.longitude.toFixed(5)}`
                  : "Unavailable"}
              </dd>
            </div>
          </dl>
          <p className={styles.note}>
            Tracking stops representing movement when the authoritative delivery state is completed
            or cancelled.
          </p>
        </div>
      </div>
    </section>
  );
}

export function AdminDeliveryMonitoring() {
  const [page, setPage] = useState(1);
  const [data, setData] = useState<{ total: number; records: AdminDeliveryPartner[] } | null>(null);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [finance, setFinance] = useState<AdminDeliveryFinance | null>(null);
  const [financeDate, setFinanceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [financeLoading, setFinanceLoading] = useState(true);
  const inFlight = useRef(false);
  const pageSize = 25;

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    try {
      const next = await deliveryMonitoringApiService.adminPartners(page, pageSize);
      setData({ total: next.total, records: next.records });
      setError(null);
      setSelectedId((current) => current ?? next.records[0]?.deliveryPartnerId ?? null);
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : "Admin delivery monitoring is unavailable.",
      );
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [page]);

  const loadFinance = useCallback(async () => {
    setFinanceLoading(true);
    try {
      setFinance(await deliveryMonitoringApiService.adminFinance(financeDate));
    } catch (reason) {
      setFinance(null);
      setError(reason instanceof Error ? reason.message : "Delivery finance is unavailable.");
    } finally {
      setFinanceLoading(false);
    }
  }, [financeDate]);

  useEffect(() => {
    void load();
    const interval = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(interval);
  }, [load]);

  useEffect(() => {
    void loadFinance();
  }, [loadFinance]);

  const records = data?.records ?? [];
  const filtered = records.filter((record) => {
    const haystack =
      `${record.displayName ?? ""} ${record.deliveryPartnerId} ${record.activeAssignment?.orderNumber ?? ""}`.toLowerCase();
    return haystack.includes(query.toLowerCase());
  });
  const selected =
    filtered.find((record) => record.deliveryPartnerId === selectedId) ?? filtered[0] ?? null;
  const liveMarkers: RealMapMarker[] = filtered.flatMap((record) => {
    if (!isCoordinate(record.location)) return [];
    return [
      {
        id: record.deliveryPartnerId,
        kind: "COURIER" as const,
        label: `${record.displayName ?? "Delivery partner"} · ${record.location.freshness.toLowerCase()}`,
        coordinate: { latitude: record.location.latitude, longitude: record.location.longitude },
      },
    ];
  });
  const markers = liveMarkers;
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));
  const displayFinance = finance;

  return (
    <div className={styles.adminWorkspace}>
      <section className={styles.workspace} aria-labelledby="admin-delivery-title">
        <header className={styles.sectionHeader}>
          <div>
            <p className={styles.eyebrow}>OPERATIONS / DELIVERY</p>
            <h2 id="admin-delivery-title">Delivery partner monitoring</h2>
            <p>Platform-wide latest known locations and active assignments.</p>
            <small className={styles.syncNote}>Updates shared by delivery partners refresh automatically every 15 seconds.</small>
          </div>
          <button
            className={styles.refresh}
            type="button"
            onClick={() => void load()}
            disabled={loading}
          >
            {loading ? "Refreshing…" : "Refresh"}
          </button>
        </header>
        <label className={styles.search}>
          Search current page
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Name, partner ID, or order reference"
          />
        </label>
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        {loading && !data ? <p className={styles.state}>Loading delivery partners…</p> : null}
        {!loading && !error && !records.length ? (
          <p className={styles.state}>No delivery partner records are available.</p>
        ) : null}
        {records.length ? (
          <div className={styles.adminGrid}>
            <div className={styles.mapFrame}>
              <RealMap markers={markers} label="Admin delivery partner map" zoom={11} />
              {!markers.length ? (
                <p className={styles.mapNotice}>No valid coordinates on this page.</p>
              ) : null}
            </div>
            <div className={styles.adminList}>
              {filtered.map((record) => (
                <button
                  className={`${styles.adminRow} ${selected?.deliveryPartnerId === record.deliveryPartnerId ? styles.adminRowSelected : ""}`}
                  key={record.deliveryPartnerId}
                  type="button"
                  onClick={() => setSelectedId(record.deliveryPartnerId)}
                >
                  <span>
                    <strong>{record.displayName ?? "Delivery partner"}</strong>
                    <small>
                      {record.activeAssignment
                        ? record.activeAssignment.orderNumber
                        : "No active assignment"}
                      {` · ${record.isOnline ? "online" : "offline"}`}
                    </small>
                  </span>
                  <FreshnessBadge freshness={record.location.freshness} />
                </button>
              ))}
              {!filtered.length ? (
                <p className={styles.state}>
                  "No partner matches this page search."
                </p>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className={styles.pagination}>
          <span>
            {data?.total ?? 0} total partners · Page {page} of {pageCount}
          </span>
          <div>
            <button
              type="button"
              disabled={loading || page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={loading || page >= pageCount}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </button>
          </div>
        </div>
      </section>
      <section className={styles.workspace} aria-labelledby="delivery-finance-title">
        <header className={styles.sectionHeader}>
          <div>
            <p className={styles.eyebrow}>COURIER FINANCE</p>
            <h2 id="delivery-finance-title">Daily delivery earnings</h2>
            <p>Review completed rides and recorded customer payments by delivery partner.</p>
          </div>
          <label className={styles.financeDate}>
            Reporting day
            <input type="date" value={financeDate} onChange={(event) => setFinanceDate(event.target.value)} />
          </label>
        </header>
        {financeLoading && !finance ? <p className={styles.state}>Loading courier finance…</p> : null}
        {displayFinance ? (
          <>
            <div className={styles.financeSummary}>
              <div className={styles.financeMetric}><span>Completed rides</span><strong>{displayFinance.summary.completedRides}</strong><small>Delivered assignments</small></div>
              <div className={styles.financeMetric}><span>Customer payments</span><strong>{formatMinor(displayFinance.summary.paidMinor, displayFinance.currency)}</strong><small>Captured online payments</small></div>
              <div className={styles.financeMetric}><span>COD delivered value</span><strong>{formatMinor(displayFinance.summary.codDeliveredMinor, displayFinance.currency)}</strong><small>Not proof of cash collection</small></div>
              <div className={styles.financeMetric}><span>Cash received</span><strong>{formatMinor(displayFinance.summary.cashReceivedMinor, displayFinance.currency)}</strong><small>Collection ledger</small></div>
              <div className={styles.financeMetric}><span>Courier earnings</span><strong>{formatMinor(displayFinance.summary.earningsMinor, displayFinance.currency)}</strong><small>Payout ledger disabled</small></div>
            </div>
            <div className={styles.financeNotice}>
              <strong>Accounting boundary</strong>
              <p>{displayFinance.sourceNotes[1]}</p>
            </div>
            <div className={styles.financeTableWrap}>
              <table className={styles.financeTable}>
                <thead><tr><th>Delivery partner</th><th>Rides</th><th>Payments captured</th><th>COD delivered</th><th>Cash received</th><th>Daily earnings</th></tr></thead>
                <tbody>
                  {displayFinance.partnersFinance.map((partner) => (
                    <tr key={partner.deliveryPartnerId}>
                      <td><strong>{partner.displayName ?? "Delivery partner"}</strong><small>{partner.deliveryPartnerId}</small></td>
                      <td>{partner.completedRides}</td>
                      <td>{formatMinor(partner.paidMinor, displayFinance.currency)}</td>
                      <td>{formatMinor(partner.codDeliveredMinor, displayFinance.currency)}</td>
                      <td>{formatMinor(partner.cashReceivedMinor, displayFinance.currency)}</td>
                      <td>{formatMinor(partner.earningsMinor, displayFinance.currency)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!displayFinance.partnersFinance.length ? <p className={styles.state}>No delivery partners are available for this day.</p> : null}
            </div>
          </>
        ) : null}
      </section>
      <section className={styles.workspace} aria-labelledby="selected-partner-title">
        <p className={styles.eyebrow}>SELECTED PARTNER</p>
        <h2 id="selected-partner-title">{selected?.displayName ?? "Select a delivery partner"}</h2>
        {selected ? (
          <div className={styles.detailPanel}>
            <dl>
              <div>
                <dt>Account status</dt>
                <dd>{stateLabel(selected.accountStatus)}</dd>
              </div>
              <div><dt>Application</dt><dd>{stateLabel(selected.approvalStatus)}</dd></div>
              <div><dt>Availability</dt><dd>{selected.isOnline ? "Online" : "Offline"}{selected.eligible ? " · eligible for assignment" : ""}</dd></div>
              <div>
                <dt>Location freshness</dt>
                <dd>
                  <FreshnessBadge freshness={selected.location.freshness} />
                </dd>
              </div>
              <div>
                <dt>Last update</dt>
                <dd>{formatTime(selected.location.recordedAt)}</dd>
              </div>
              <div><dt>Coordinates</dt><dd>{isCoordinate(selected.location) ? `${selected.location.latitude.toFixed(5)}, ${selected.location.longitude.toFixed(5)}` : "Unavailable"}</dd></div>
              <div>
                <dt>Assignment</dt>
                <dd>
                  {selected.activeAssignment
                    ? `${selected.activeAssignment.orderNumber} · ${stateLabel(selected.activeAssignment.status)}`
                    : "None recorded"}
                </dd>
              </div>
            </dl>
            <p className={styles.note}>
              This Admin-only view shows the latest location shared while online or the latest active-delivery position. Idle GPS requires foreground permission and stops refreshing when the app is backgrounded; it does not provide route history or ETA.
            </p>
          </div>
        ) : (
          <p className={styles.state}>Choose a record from the current page.</p>
        )}
      </section>
    </div>
  );
}

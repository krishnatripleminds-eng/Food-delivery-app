"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { adminOrderApiService, type AdminOrderDetail, type AdminOrderRow, type DispatchPartner } from "@/services/admin-order-api-service";
import styles from "./admin-order-desk.module.css";

const statuses = ["PLACED", "ACCEPTED", "PREPARING", "READY_FOR_PICKUP", "ASSIGNED", "PICKED_UP", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];
const money = (minor: number, currency = "INR") => new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(minor / 100);

export function AdminOrderDesk() {
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [partners, setPartners] = useState<DispatchPartner[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AdminOrderDetail | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [partnerId, setPartnerId] = useState("");
  const [reason, setReason] = useState("");
  const [etaMin, setEtaMin] = useState("");
  const [etaMax, setEtaMax] = useState("");
  const [etaReason, setEtaReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setBusy(true); setError(null);
    try {
      const [result, courierResult] = await Promise.all([
        adminOrderApiService.list({ page, status, search }),
        adminOrderApiService.dispatchPartners(),
      ]);
      setOrders(result.records); setTotal(result.total);
      setPartners(courierResult.records.filter((partner) => partner.eligible));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load the order desk.");
    } finally { setBusy(false); }
  }, [page, search, status]);

  useEffect(() => { void load(); }, [load]);
  const pages = Math.max(1, Math.ceil(total / 25));
  const reassignable = selected && ["READY_FOR_PICKUP", "ASSIGNED"].includes(selected.status);

  const openDetail = async (row: AdminOrderRow) => {
    setError(null); setNotice(null); setSelectedId(row.orderNumber); setSelected(null);
    try { setSelected(await adminOrderApiService.detail(row.orderNumber)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not load order details."); }
  };

  const submitReassignment = async () => {
    if (!selected || !partnerId || reason.trim().length < 5) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const updated = await adminOrderApiService.reassign(selected.orderNumber, partnerId, reason.trim());
      setSelected(updated); setPartnerId(""); setReason("");
      setNotice(`Courier reassigned for ${selected.orderNumber}. The change was recorded in the platform audit log.`);
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Courier reassignment failed."); }
    finally { setBusy(false); }
  };

  const itemCount = useMemo(() => selected?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0, [selected]);

  const submitEta = async () => {
    if (!selected || !etaMin || !etaMax || etaReason.trim().length < 5) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      const updated = await adminOrderApiService.overrideEta(selected.orderNumber, Number(etaMin), Number(etaMax), etaReason.trim());
      setSelected(updated); setEtaReason("");
      setNotice(`ETA updated for ${selected.orderNumber}; the before and after values are in the platform audit log.`);
      await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "ETA update failed."); }
    finally { setBusy(false); }
  };

  return <div className={styles.desk}>
    <section className={styles.toolbar} aria-label="Order filters">
      <label>Search<input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Order, restaurant, customer, courier" /></label>
      <label>Status<select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}><option value="">All statuses</option>{statuses.map((value) => <option key={value}>{value}</option>)}</select></label>
      <button type="button" onClick={() => void load()} disabled={busy}>{busy ? "Loading…" : "Refresh"}</button>
    </section>
    {error ? <p className={styles.error} role="alert">{error}</p> : null}
    {notice ? <p className={styles.notice} role="status">{notice}</p> : null}
    <div className={styles.layout}>
      <section className={styles.tableCard}>
        <div className={styles.sectionHead}><div><span>LIVE ORDER OPERATIONS</span><h2>Orders <small>{total}</small></h2></div><p>Newest orders first</p></div>
        {orders.length ? <div className={styles.scroll}><table><thead><tr><th>Order</th><th>Customer / Restaurant</th><th>Status</th><th>Courier</th><th>Total</th><th>Placed</th></tr></thead><tbody>
          {orders.map((order) => <tr key={order.id} className={selectedId === order.orderNumber ? styles.activeRow : ""} onClick={() => void openDetail(order)} tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter") void openDetail(order); }}>
            <td><strong>{order.orderNumber}</strong><small>{order.paymentMethod} · {order.paymentState}</small></td>
            <td><strong>{order.customerName || "Customer"}</strong><small>{order.restaurantName}</small></td>
            <td><span className={styles.status}>{order.status.replaceAll("_", " ")}</span></td>
            <td>{order.courierName || <span className={styles.muted}>Unassigned</span>}<small>{order.assignmentStatus || "No dispatch record"}</small></td>
            <td>{money(order.totalMinor, order.currency)}</td>
            <td>{new Date(order.createdAt).toLocaleString()}</td>
          </tr>)}
        </tbody></table></div> : <p className={styles.empty}>{busy ? "Loading orders…" : "No orders match these filters."}</p>}
        <div className={styles.pagination}><span>Page {page} of {pages}</span><div><button type="button" disabled={page <= 1 || busy} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page >= pages || busy} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
      </section>

      <aside className={styles.detailCard}>
        {!selected ? <div className={styles.detailEmpty}><span>ORDER CONTROL</span><h2>Select an order</h2><p>Inspect item snapshots, payment state, delivery assignment and status history.</p></div> : <>
          <div className={styles.sectionHead}><div><span>ORDER DETAIL</span><h2>{selected.orderNumber}</h2></div><button type="button" className={styles.close} onClick={() => { setSelected(null); setSelectedId(null); }}>Close</button></div>
          <div className={styles.summary}><span>{selected.status.replaceAll("_", " ")}</span><p>{selected.merchant.name}</p><small>{selected.placedAt ? new Date(selected.placedAt).toLocaleString() : ""} · {itemCount} items</small><strong>{money(selected.totals.finalTotalMinor)}</strong></div>
          <h3>Delivery estimate</h3>
          <p className={styles.assignment}>Customer estimate: {selected.estimatedDeliveryTime || "Not set"}</p>
          {! ["DELIVERED", "CANCELLED", "REJECTED"].includes(selected.status) ? <div className={styles.dispatchForm}>
            <label>Minimum minutes<input type="number" min={5} max={360} value={etaMin} onChange={(event) => setEtaMin(event.target.value)} placeholder="e.g. 35" /></label>
            <label>Maximum minutes<input type="number" min={5} max={420} value={etaMax} onChange={(event) => setEtaMax(event.target.value)} placeholder="e.g. 50" /></label>
            <label>Reason for ETA change<textarea value={etaReason} onChange={(event) => setEtaReason(event.target.value)} minLength={5} maxLength={240} placeholder="Explain the operational change" /></label>
            <button type="button" className={styles.primary} disabled={busy || !etaMin || !etaMax || etaReason.trim().length < 5 || Number(etaMax) < Number(etaMin)} onClick={() => void submitEta()}>{busy ? "Saving…" : "Update customer ETA"}</button>
            <small>Writes to the shared order record and creates an audit entry. Delivery partner GPS tracking remains independent.</small>
          </div> : <p className={styles.locked}>ETA intervention is closed for this order.</p>}
          <h3>Order items</h3>
          <ul className={styles.items}>{selected.items.map((item) => <li key={item.id}><span>{item.quantity} × {item.name}</span><strong>{money(item.lineTotalMinor)}</strong></li>)}</ul>
          <h3>Delivery assignment</h3>
          <p className={styles.assignment}>{selected.deliveryAssignment ? `${selected.deliveryAssignment.status.replaceAll("_", " ")} · ${selected.deliveryAssignment.deliveryPartnerId || "No courier"}` : "No assignment created yet"}</p>
          {reassignable ? <div className={styles.dispatchForm}>
            <label>Available approved couriers<select value={partnerId} onChange={(event) => setPartnerId(event.target.value)}><option value="">Choose courier</option>{partners.map((partner) => <option key={partner.deliveryPartnerId} value={partner.deliveryPartnerId}>{partner.displayName || partner.deliveryPartnerId} · online · location {partner.location.freshness.toLowerCase()}</option>)}</select></label>
            {!partners.length ? <small>No approved, active, recently online couriers without another active assignment are available.</small> : null}
            <label>Reason for reassignment<textarea value={reason} onChange={(event) => setReason(event.target.value)} minLength={5} maxLength={240} placeholder="Add a short operational reason" /></label>
            <button type="button" className={styles.primary} disabled={busy || !partnerId || reason.trim().length < 5} onClick={() => void submitReassignment()}>{busy ? "Saving…" : "Reassign courier"}</button>
            <small>Only before pickup. The action is recorded in the audit log. The current courier app has no admin-triggered push-notification channel yet.</small>
          </div> : <p className={styles.locked}>Courier reassignment closes after pickup to protect delivery custody.</p>}
          <h3>Status history</h3>
          <ol className={styles.timeline}>{selected.timeline.map((event, index) => <li key={`${event.timestamp}-${index}`}><strong>{String(event.status || "UPDATE").replaceAll("_", " ")}</strong><small>{new Date(event.timestamp).toLocaleString()}</small></li>)}</ol>
        </>}
      </aside>
    </div>
  </div>;
}

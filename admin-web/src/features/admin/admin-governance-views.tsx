"use client";

import { useCallback, useEffect, useState } from "react";
import { adminGovernanceApiService, type AdminAuditEvent, type AdminCustomerAccount, type AdminCustomerDetail } from "@/services/admin-governance-api-service";
import styles from "./admin-governance-views.module.css";

export function AdminCustomerAccounts() {
  const [records, setRecords] = useState<AdminCustomerAccount[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [detail, setDetail] = useState<AdminCustomerDetail | null>(null);
  const [detailLoadingId, setDetailLoadingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const result = await adminGovernanceApiService.customers({ page, status, search });
      setRecords(result.records);
      setTotal(result.total);
      setLastUpdated(new Date());
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Customer records could not be loaded."); }
    finally { setLoading(false); }
  }, [page, status, search]);
  useEffect(() => { void load(); }, [load]);

  const openDetails = async (account: AdminCustomerAccount) => {
    setDetailLoadingId(account.id); setError("");
    try { setDetail(await adminGovernanceApiService.customerDetail(account.id)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Customer details could not be loaded."); }
    finally { setDetailLoadingId(null); }
  };

  const changeStatus = async (account: AdminCustomerAccount) => {
    if (reason.trim().length < 5) { setError("Enter a reason of at least five characters before changing account access."); return; }
    const next = account.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
    if (!window.confirm(`${next === "SUSPENDED" ? "Suspend" : "Restore"} ${account.displayName || "this customer"}?`)) return;
    setBusyId(account.id); setError(""); setNotice("");
    try {
      await adminGovernanceApiService.setCustomerStatus(account.id, next, reason.trim());
      setNotice(`Customer account ${next === "SUSPENDED" ? "suspended" : "restored"}. The action was audited.`);
      setReason(""); await load();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Account status could not be changed."); }
    finally { setBusyId(null); }
  };

  return <div className={styles.view}>
    <section className={styles.controls}>
      <label>Find customer<input value={search} onChange={(event) => { setPage(1); setSearch(event.target.value); }} placeholder="Name or account email" /></label>
      <label>Account state<select value={status} onChange={(event) => { setPage(1); setStatus(event.target.value); }}><option value="">All states</option><option>ACTIVE</option><option>SUSPENDED</option><option>DISABLED</option><option>PENDING</option></select></label>
      <label className={styles.reason}>Reason for access change<input value={reason} onChange={(event) => setReason(event.target.value)} minLength={5} maxLength={240} placeholder="Required and saved to the audit log" /></label>
      <button className={styles.refreshButton} type="button" onClick={() => void load()} disabled={loading} aria-busy={loading}>
        {loading ? "Refreshing…" : "Refresh accounts"}
      </button>
      <span className={styles.refreshMeta} aria-live="polite">
        {loading ? "Syncing latest records" : lastUpdated ? `Updated ${lastUpdated.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "Ready to sync"}
      </span>
    </section>
    {error ? <p className={styles.error} role="alert">{error}</p> : null}{notice ? <p className={styles.notice} role="status">{notice}</p> : null}
    <div className={styles.tableCard}>
      <header><div><span>Customer access</span><h2>Accounts <small>{total}</small></h2></div><p>Contact details are masked. Active orders prevent suspension.</p></header>
      <div className={styles.scroll}><table><thead><tr><th>Customer</th><th>Created</th><th>Orders</th><th>Active order</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {records.map((account) => <tr key={account.id}><td><strong>{account.displayName || "Mealora customer"}</strong><small>{account.email || "Email unavailable"}</small></td><td>{new Date(account.createdAt).toLocaleDateString()}</td><td>{account.orderCount}</td><td>{account.hasActiveOrder ? <span className={styles.hold}>In progress</span> : "None"}</td><td><span className={styles.state}>{account.status}</span></td><td className={styles.customerActions}><button type="button" className={styles.viewDetails} aria-label={`View ${account.displayName || "customer"} details`} onClick={() => void openDetails(account)}>{detailLoadingId === account.id ? "Loading…" : "View details"}</button><button type="button" className={account.status === "SUSPENDED" ? styles.restore : styles.suspend} disabled={busyId === account.id || (account.status === "ACTIVE" && account.hasActiveOrder) || !["ACTIVE", "SUSPENDED"].includes(account.status)} onClick={() => void changeStatus(account)}>{busyId === account.id ? "Saving…" : account.status === "SUSPENDED" ? "Restore" : "Suspend"}</button></td></tr>)}
      </tbody></table></div>
      {detail ? <section className={styles.customerDetail} aria-label={`Customer details for ${detail.customer.displayName || "customer"}`}>
        <header className={styles.customerDetailHeader}><div><span>Customer profile</span><h3>{detail.customer.displayName || "Mealora customer"}</h3><p>Joined {new Date(detail.customer.createdAt).toLocaleDateString()} · Updated {new Date(detail.customer.updatedAt).toLocaleDateString()}</p></div><button type="button" onClick={() => setDetail(null)}>Close details</button></header>
        <div className={styles.customerFacts}>
          <div><span>Email</span><strong>{detail.customer.email || "Not provided"}</strong></div>
          <div><span>Mobile</span><strong>{detail.customer.phone || "Not provided"}</strong></div>
          <div><span>Account</span><strong>{detail.customer.status}</strong></div>
          <div><span>Food preference</span><strong>{detail.customer.foodPreference || "Not set"}</strong></div>
          <div><span>Interests</span><strong>{detail.customer.foodInterests.length ? detail.customer.foodInterests.join(", ") : "Not set"}</strong></div>
          <div><span>Preferences completed</span><strong>{detail.customer.preferencesCompleted ? "Yes" : "No"}</strong></div>
        </div>
        <div className={styles.customerStats}><div><strong>{detail.summary.orderCount}</strong><span>Orders</span></div><div><strong>{detail.summary.deliveredCount}</strong><span>Delivered</span></div><div><strong>{new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(detail.summary.lifetimeSpendMinor / 100)}</strong><span>Delivered order value</span></div></div>
        <div className={styles.customerDetailColumns}>
          <section><h4>Order history <small>Latest {detail.orders.length}</small></h4>{detail.orders.length ? <div className={styles.customerOrderList}>{detail.orders.map((order) => <article key={order.id}>
            <div className={styles.customerOrderHead}><div><strong>{order.restaurantName}</strong><span>{order.orderNumber} · {new Date(order.createdAt).toLocaleString()}</span></div><b>{order.status.replaceAll("_", " ")}</b></div>
            <p>{order.items.map((item) => `${item.quantity}× ${item.name}${item.customizations.length ? ` (${item.customizations.map((choice) => choice.option).join(", ")})` : ""}`).join(" · ") || "No item details recorded"}</p>
            <div className={styles.customerOrderFoot}><span>{order.paymentMethod} · {order.paymentState.replaceAll("_", " ")}</span><strong>{new Intl.NumberFormat("en-IN", { style: "currency", currency: order.currency || "INR", maximumFractionDigits: 0 }).format(order.totalMinor / 100)}</strong></div>
            <small>{order.deliveryStatus ? `Delivery: ${order.deliveryStatus.replaceAll("_", " ")}` : "Delivery not assigned"}{order.deliveryPartnerName ? ` · ${order.deliveryPartnerName}` : ""}</small>
            {order.timeline.length ? <div className={styles.customerTimeline}>{order.timeline.map((event, index) => <span key={`${order.id}-${event.at}-${index}`}>{event.status.replaceAll("_", " ")} · {new Date(event.at).toLocaleString()}</span>)}</div> : null}
          </article>)}</div> : <p className={styles.customerEmpty}>No orders are stored for this account.</p>}</section>
          <div className={styles.customerSideDetails}>
            <section><h4>Saved addresses <small>{detail.savedAddresses.length}</small></h4>{detail.savedAddresses.length ? detail.savedAddresses.map((address) => <article className={styles.customerAddress} key={address.id}><strong>{address.label}{address.isDefault ? " · Default" : ""}</strong><span>{address.recipientName} · {[address.locality, address.city, address.state, address.postalCode].filter(Boolean).join(", ")}</span></article>) : <p className={styles.customerEmpty}>No saved addresses.</p>}</section>
            <section><h4>Support <small>{detail.supportTickets.length}</small></h4>{detail.supportTickets.length ? detail.supportTickets.map((ticket) => <article className={styles.customerAddress} key={ticket.reference}><strong>{ticket.category} · {ticket.status}</strong><span>{ticket.reference}{ticket.orderNumber ? ` · ${ticket.orderNumber}` : ""} · {new Date(ticket.createdAt).toLocaleDateString()}</span><p>{ticket.description}</p></article>) : <p className={styles.customerEmpty}>No support tickets.</p>}</section>
            <section><h4>Reviews <small>{detail.reviews.length}</small></h4>{detail.reviews.length ? detail.reviews.map((review) => <article className={styles.customerAddress} key={`${review.orderNumber}-${review.createdAt}`}><strong>{review.restaurantName} · {review.restaurantRating}/5</strong><span>{review.orderNumber} · {new Date(review.createdAt).toLocaleDateString()}</span><p>{review.comment || "No written comment."}</p></article>) : <p className={styles.customerEmpty}>No reviews.</p>}</section>
          </div>
        </div>
        <p className={styles.customerPrivacy}>Contact details and order records are shown only in the authenticated Admin workspace. Address street details and payment credentials are not exposed here.</p>
      </section> : null}
      {!records.length ? <p className={styles.empty}>No customer accounts found for these filters.</p> : null}
      <footer><span>Page {page} of {Math.max(1, Math.ceil(total / 25))}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page * 25 >= total} onClick={() => setPage((value) => value + 1)}>Next</button></div></footer>
    </div>
  </div>;
}

export function AdminAuditLog() {
  const [records, setRecords] = useState<AdminAuditEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState("");
  const [entityType, setEntityType] = useState("");
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    setError("");
    try { const result = await adminGovernanceApiService.audit({ page, eventType, entityType }); setRecords(result.records); setTotal(result.total); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Audit records could not be loaded."); }
  }, [page, eventType, entityType]);
  useEffect(() => { void load(); }, [load]);
  return <div className={styles.view}>
    <section className={styles.controls}>
      <label>Event type<input value={eventType} onChange={(event) => { setPage(1); setEventType(event.target.value); }} placeholder="Search event names" /></label>
      <label>Entity type<input value={entityType} onChange={(event) => { setPage(1); setEntityType(event.target.value); }} placeholder="Any entity type" /></label>
      <button type="button" onClick={() => void load()}>Refresh</button>
    </section>
    {error ? <p className={styles.error} role="alert">{error}</p> : null}
    <div className={styles.tableCard}>
      <header><div><span>APPEND-ONLY GOVERNANCE EVENTS</span><h2>Audit log <small>{total}</small></h2></div><p>Sensitive fields are redacted by the API.</p></header>
      <div className={styles.auditList}>{records.map((event) => <article key={event.id}><div className={styles.auditTop}><strong>{event.eventType.replaceAll("_", " ")}</strong><time>{new Date(event.createdAt).toLocaleString()}</time></div><p>{event.entityType} · {event.entityId}</p><small>By {event.actorName || "Admin"}{event.actorEmail ? ` · ${event.actorEmail}` : ""}</small>{event.changes && typeof event.changes === "object" && Object.keys(event.changes).length ? <details><summary>Change details</summary><pre>{JSON.stringify(event.changes, null, 2)}</pre></details> : null}</article>)}</div>
      {!records.length ? <p className={styles.empty}>No audit events match these filters.</p> : null}
      <footer><span>Page {page} of {Math.max(1, Math.ceil(total / 50))}</span><div><button type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button type="button" disabled={page * 50 >= total} onClick={() => setPage((value) => value + 1)}>Next</button></div></footer>
    </div>
  </div>;
}

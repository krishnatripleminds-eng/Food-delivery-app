"use client";

import Link from "next/link";
import { Fragment, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { apiConfig } from "@/config/api-config";
import { publicConfig } from "@/config/public-config";
import { OperationsShell } from "@/features/operations/operations-foundation";
import { UtensilsIcon } from "@/components/ui/icons";
import {
  type AdminFinanceData,
  type AdminFinanceFilters,
  type AdminSettlementReadiness,
  createAdminSettlementBatch,
  approveAdminSettlementBatch,
  loadAdminSettlementBatches,
  loadAdminFinance,
  loadAdminSettlementReadiness,
  markAdminSettlementPaid,
} from "@/services/admin-finance-api-service";
import { type AdminOverviewData, loadAdminOverview } from "@/services/admin-overview-api-service";
import { adminRestaurantApiService, type AdminRestaurantDetail, type RestaurantPartnerChange } from "@/services/admin-restaurant-api-service";
import { deliveryOnboardingApiService, type DeliveryApplication } from "@/services/delivery-onboarding-api-service";
import { AdminDeliveryMonitoring } from "@/features/delivery/delivery-monitoring";
import { AdminOrderDesk } from "@/features/admin/admin-order-desk";
import { AdminAuditLog, AdminCustomerAccounts } from "@/features/admin/admin-governance-views";
import {
  adminPlatformApiService,
  type PlatformCategory,
  type PlatformContentItem,
  type PlatformConfiguration,
  type PlatformOffer,
  type PlatformRule,
  type ServiceZone,
  type ServiceZoneCoordinate,
} from "@/services/admin-platform-api-service";
import type { PartnerRestaurant } from "@/services/partner-api-service";
import { useAuthSession } from "@/state/auth-session";
import { ServiceZoneMap } from "@/components/ui/service-zone-map";
import { adminReviewApiService, type AdminReview, type ReviewModerationStatus } from "@/services/admin-review-api-service";
import { listSupportReports, updateSupportReport, SUPPORT_REPORT_UPDATED_EVENT, type SupportReport, type SupportReportStatus } from "@/services/support-report-service";
import styles from "./admin-portal.module.css";

export type AdminSection =
  | "dashboard"
  | "approvals"
  | "restaurant-management"
  | "delivery-management"
  | "customer-management"
  | "customer-app"
  | "restaurant-app"
  | "delivery-app"
  | "configuration"
  | "categories"
  | "service-zones"
  | "fees"
  | "finance"
  | "settlements"
  | "delivery"
  | "orders"
  | "taxes"
  | "offers"
  | "feature-flags"
  | "notifications"
  | "integrations"
  | "platform-health"
  | "audit"
  | "security"
  | "content"
  | "reviews"
  | "reports"
  | "releases";


const records: Record<
  Exclude<AdminSection, "dashboard">,
  { eyebrow: string; title: string; description: string }
> = {
  approvals: {
    eyebrow: "01 / APPROVALS",
    title: "Review what enters the platform.",
    description:
      "Authenticated restaurant registration review with server-controlled approval decisions.",
  },
  "restaurant-management": {
    eyebrow: "MANAGEMENT / RESTAURANTS",
    title: "Manage restaurant partners.",
    description: "Track restaurant partners and the changes they make across the platform.",
  },
  "delivery-management": {
    eyebrow: "MANAGEMENT / DELIVERY PARTNERS",
    title: "Manage delivery partners.",
    description: "Review delivery-partner applications and control their platform access.",
  },
  "customer-management": {
    eyebrow: "MANAGEMENT / CUSTOMERS",
    title: "Manage customer access responsibly.",
    description: "Search customer accounts, review order impact, and suspend or restore access with an audited reason.",
  },
  "customer-app": {
    eyebrow: "CONNECTED APP / CUSTOMER",
    title: "Customer app accounts and activity.",
    description: "Customer identities, contact details, saved addresses, preferences, order history, and support context.",
  },
  "restaurant-app": {
    eyebrow: "CONNECTED APP / RESTAURANT",
    title: "Restaurant app partners and menus.",
    description: "Restaurant profiles, operating and publication status, menu catalogues, and partner-submitted changes.",
  },
  "delivery-app": {
    eyebrow: "CONNECTED APP / DELIVERY",
    title: "Delivery app partners and operations.",
    description: "Partner applications, approval state, availability, assigned deliveries, route activity, and delivery history.",
  },
  configuration: {
    eyebrow: "02 / CONFIGURATION",
    title: "Platform settings with clear boundaries.",
    description: "Grouped platform identity, defaults, and customer-facing configuration.",
  },
  categories: {
    eyebrow: "03 / TAXONOMY",
    title: "Shape the platform vocabulary.",
    description: "Global categories and classifications, separate from merchant menus.",
  },
  "service-zones": {
    eyebrow: "04 / SERVICE ZONES",
    title: "Define where the platform operates.",
    description: "Coverage and activation presentation for platform service areas.",
  },
  fees: {
    eyebrow: "05 / FEES",
    title: "Configure platform fee rules.",
    description: "Rules are shown for governance; this is not payment execution.",
  },
  finance: {
    eyebrow: "08 / FINANCE",
    title: "Trace every platform rupee.",
    description:
      "Read-only payment records, reconciliation signals, and COD visibility from authoritative order data.",
  },
  settlements: {
    eyebrow: "09 / SETTLEMENT READINESS",
    title: "Know what can be settled.",
    description:
      "Merchant-level source totals and exclusions, without pretending an unconfigured payable is ready to transfer.",
  },
  delivery: {
    eyebrow: "08 / DELIVERY MONITORING",
    title: "See delivery operations clearly.",
    description:
      "Read-only platform monitoring of courier locations, freshness, and active assignments.",
  },
  orders: {
    eyebrow: "ORDER OPERATIONS / DISPATCH",
    title: "Manage every active order.",
    description: "Inspect order snapshots and assign an eligible delivery partner before pickup.",
  },
  taxes: {
    eyebrow: "06 / TAXES",
    title: "Keep tax policy visible.",
    description: "Platform-level rates and applicability without a calculation engine.",
  },
  offers: {
    eyebrow: "07 / PLATFORM OFFERS",
    title: "Promote the platform, globally.",
    description: "Platform-wide coupons and campaigns, distinct from merchant offers.",
  },
  "feature-flags": {
    eyebrow: "08 / FEATURE FLAGS",
    title: "Control platform capabilities.",
    description: "Rollout presentation for future runtime feature controls.",
  },
  notifications: {
    eyebrow: "09 / NOTIFICATIONS",
    title: "Configure platform messaging.",
    description: "Templates and channels, without sending notifications.",
  },
  integrations: {
    eyebrow: "10 / INTEGRATIONS",
    title: "See the platform connections.",
    description: "Health and configuration visibility with secrets kept out of view.",
  },
  "platform-health": {
    eyebrow: "11 / PLATFORM HEALTH",
    title: "Know when the platform is healthy.",
    description: "Service and incident visibility, not day-to-day operations.",
  },
  audit: {
    eyebrow: "12 / AUDIT",
    title: "Immutable platform history.",
    description: "Readable governance events with no casual edit or delete controls.",
  },
  security: {
    eyebrow: "13 / SECURITY",
    title: "Protect privileged access.",
    description: "Security policy and alert visibility without implementing authentication.",
  },
  content: {
    eyebrow: "14 / CONTENT",
    title: "Curate the platform surface.",
    description: "Platform announcements and promotional content presentation.",
  },
  reviews: {
    eyebrow: "MODERATION / REVIEWS",
    title: "Keep customer feedback healthy.",
    description: "Review, hide, restore, or remove feedback for restaurant and delivery partners.",
  },
  reports: {
    eyebrow: "SUPPORT / REPORTS",
    title: "Resolve customer reports.",
    description: "See every issue raised from an order and keep its resolution status current.",
  },
  releases: {
    eyebrow: "RELEASE GOVERNANCE",
    title: "Ship app changes with guardrails.",
    description: "Review update readiness, native-build boundaries, staged rollout guidance, and the Expo project consoles for all three Mealora apps.",
  },
};

function Panel({
  eyebrow,
  title,
  children,
  mode = "READ ONLY / POLICY",
  className,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
  mode?: string;
  className?: string;
}) {
  return (
    <section className={`${styles.panel} ${className ?? ""}`}>
      <div className={styles.panelHead}>
        <div>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h2>{title}</h2>
        </div>
        <span className={styles.mono}>{mode}</span>
      </div>
      {children}
    </section>
  );
}
function SimpleTable({ headers, rows }: { headers: string[]; rows: string[][] }) {
  return (
    <div className={styles.tableWrap}>
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row[0]}>
              {row.map((cell) => (
                <td key={`${row[0]}-${cell}`}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PlatformConfigurationView() {
  const [value, setValue] = useState<PlatformConfiguration | null>(null);
  const [draft, setDraft] = useState({ platformName: "", defaultCurrency: "INR", serviceRadiusKm: 12, discoveryEnabled: true, customerCancellationWindowMinutes: 10 });
  const [content, setContent] = useState<PlatformContentItem[]>([]);
  const [contentDraft, setContentDraft] = useState({ kind: "FOOTER_LINK", sectionKey: "company", title: "", label: "", body: "", destination: "#", displayOrder: 0, published: false, visible: true });
  const [state, setState] = useState("Loading…");
  const load = useCallback(async () => { try { const [next, items] = await Promise.all([adminPlatformApiService.configuration(), adminPlatformApiService.content()]); setValue(next); setContent(items); setDraft({ platformName: next.platformName, defaultCurrency: next.defaultCurrency, serviceRadiusKm: next.serviceRadiusKm, discoveryEnabled: next.discoveryEnabled, customerCancellationWindowMinutes: next.customerCancellationWindowMinutes ?? 10 }); setState("Saved"); } catch (error) { setState(error instanceof Error ? error.message : "Unable to load configuration."); } }, []);
  useEffect(() => { void load(); }, [load]);
  const updateItem = async (item: PlatformContentItem, changes: Partial<PlatformContentItem>) => { setState("Saving content…"); try { const next = await adminPlatformApiService.updateContent(item.id, changes); setContent((items) => items.map((current) => current.id === next.id ? next : current)); setState("Saved"); } catch (error) { setState(error instanceof Error ? error.message : "Unable to save content."); } };
  const createItem = async () => { if (!contentDraft.label.trim() && !contentDraft.title.trim() && !contentDraft.body.trim()) { setState("Add a label, title, or body before saving."); return; } setState("Creating content…"); try { const next = await adminPlatformApiService.createContent({ ...contentDraft, label: contentDraft.label.trim() || null, title: contentDraft.title.trim() || null, body: contentDraft.body.trim() || null, destination: contentDraft.destination.trim() || null }); setContent((items) => [...items, next]); setContentDraft({ ...contentDraft, title: "", label: "", body: "" }); setState("Draft saved"); } catch (error) { setState(error instanceof Error ? error.message : "Unable to create content."); } };
  const contentGroup = (kind: string) => content.filter((item) => item.kind === kind);
  const renderContentEditor = (kind: string, heading: string, description: string) => <section className={styles.configSection} key={kind}><div className={styles.panelHead}><div><p className={styles.eyebrow}>{kind === "HEADER_LINK" ? "HEADER NAVIGATION" : kind === "FOOTER_LINK" ? "FOOTER NAVIGATION" : "LANDING CONTENT"}</p><h3>{heading}</h3></div><span className={styles.mono}>{contentGroup(kind).length} ITEMS</span></div><p className={styles.note}>{description}</p><div className={styles.contentEditor}>{contentGroup(kind).map((item) => <div className={`${styles.contentRow} ${kind === "LANDING_COPY" ? styles.contentRowCopy : ""}`} key={item.id}>{kind === "LANDING_COPY" ? <><input aria-label={`Title for ${item.title ?? "content item"}`} placeholder="Title" value={item.title ?? ""} onChange={(event) => setContent((items) => items.map((current) => current.id === item.id ? { ...current, title: event.target.value } : current))} onBlur={(event) => void updateItem(item, { title: event.target.value })} /><textarea aria-label={`Body for ${item.title ?? "content item"}`} placeholder="Body copy" value={item.body ?? ""} onChange={(event) => setContent((items) => items.map((current) => current.id === item.id ? { ...current, body: event.target.value } : current))} onBlur={(event) => void updateItem(item, { body: event.target.value })} /></> : <input aria-label={`Label for ${item.label ?? item.title ?? "content item"}`} placeholder="Label" value={item.label ?? ""} onChange={(event) => setContent((items) => items.map((current) => current.id === item.id ? { ...current, label: event.target.value } : current))} onBlur={(event) => void updateItem(item, { label: event.target.value })} />}<input aria-label={`Destination for ${item.label ?? item.title ?? "content item"}`} placeholder="/path or https://…" value={item.destination ?? ""} onChange={(event) => setContent((items) => items.map((current) => current.id === item.id ? { ...current, destination: event.target.value } : current))} onBlur={(event) => void updateItem(item, { destination: event.target.value })} /><input aria-label={`Display order for ${item.label ?? item.title ?? "content item"}`} type="number" min={0} value={item.displayOrder} onChange={(event) => setContent((items) => items.map((current) => current.id === item.id ? { ...current, displayOrder: Number(event.target.value) } : current))} onBlur={(event) => void updateItem(item, { displayOrder: Number(event.target.value) })} /><select aria-label={`Publication for ${item.label ?? item.title ?? "content item"}`} value={`${item.visible ? "visible" : "hidden"}-${item.published ? "published" : "draft"}`} onChange={(event) => { const [visibility, publication] = event.target.value.split("-"); void updateItem(item, { visible: visibility === "visible", published: publication === "published" }); }}><option value="visible-published">Published & visible</option><option value="visible-draft">Draft & visible</option><option value="hidden-draft">Hidden</option></select></div>)}</div></section>;
  return <Panel eyebrow="PLATFORM SETTINGS" title="Control your public experience" mode="LIVE / PERSISTED" className={styles.configurationPanel}><div className={styles.configIntro}><div><p>Edit platform defaults and every managed navigation/content item used by the public landing page.</p><span>Changes remain drafts until you publish the item.</span></div><strong>{state}</strong></div><div className={styles.formGrid}><label>Platform name<input value={draft.platformName} onChange={(event) => setDraft({ ...draft, platformName: event.target.value })} /></label><label>Default currency<select value={draft.defaultCurrency} onChange={(event) => setDraft({ ...draft, defaultCurrency: event.target.value })}><option>INR</option></select></label><label>Default service radius (km)<input type="number" min={1} max={100} value={draft.serviceRadiusKm} onChange={(event) => setDraft({ ...draft, serviceRadiusKm: Number(event.target.value) })} /></label><label>Customer discovery<select value={draft.discoveryEnabled ? "enabled" : "disabled"} onChange={(event) => setDraft({ ...draft, discoveryEnabled: event.target.value === "enabled" })}><option value="enabled">Enabled</option><option value="disabled">Disabled</option></select></label><label>Customer cancellation window (minutes)<input type="number" min={1} max={120} value={draft.customerCancellationWindowMinutes} onChange={(event) => setDraft({ ...draft, customerCancellationWindowMinutes: Number(event.target.value) })} /><small>Customers can cancel only until this timer expires.</small></label></div><div className={styles.actions}><button type="button" onClick={() => void load()}>Reload</button><button type="button" onClick={async () => { setState("Saving…"); try { const next = await adminPlatformApiService.updateConfiguration(draft); setValue(next); setState("Saved"); } catch (error) { setState(error instanceof Error ? error.message : "Save failed."); } }}>{state === "Saving…" ? "Saving…" : "Save platform settings"}</button></div><p className={styles.note}>Last updated {value?.updatedAt ? new Date(value.updatedAt).toLocaleString() : "—"}</p><div className={styles.contentCreate}><select aria-label="Content type" value={contentDraft.kind} onChange={(event) => setContentDraft({ ...contentDraft, kind: event.target.value, sectionKey: event.target.value === "HEADER_LINK" ? "main" : event.target.value === "FOOTER_LINK" ? "company" : "hero" })}><option value="HEADER_LINK">Header navigation link</option><option value="FOOTER_LINK">Footer link</option><option value="LANDING_COPY">Landing page copy</option></select><input aria-label="Content section" placeholder="Section (e.g. company, hero)" value={contentDraft.sectionKey} onChange={(event) => setContentDraft({ ...contentDraft, sectionKey: event.target.value })} /><input aria-label="Content label" placeholder="Label" value={contentDraft.label} onChange={(event) => setContentDraft({ ...contentDraft, label: event.target.value })} /><input aria-label="Content title" placeholder="Title" value={contentDraft.title} onChange={(event) => setContentDraft({ ...contentDraft, title: event.target.value })} /><input aria-label="Content body" placeholder="Description or body copy" value={contentDraft.body} onChange={(event) => setContentDraft({ ...contentDraft, body: event.target.value })} /><input aria-label="Content destination" placeholder="/path or https://…" value={contentDraft.destination} onChange={(event) => setContentDraft({ ...contentDraft, destination: event.target.value })} /><input aria-label="Content display order" type="number" min={0} value={contentDraft.displayOrder} onChange={(event) => setContentDraft({ ...contentDraft, displayOrder: Number(event.target.value) })} /><label className={styles.inlineCheck}><input type="checkbox" checked={contentDraft.published} onChange={(event) => setContentDraft({ ...contentDraft, published: event.target.checked })} /> Publish now</label><button type="button" onClick={() => void createItem()}>Add content item</button></div>{renderContentEditor("HEADER_LINK", "Header navigation", "Manage the links customers see in the main navigation. Keep labels short and destinations stable.")}{renderContentEditor("FOOTER_LINK", "Footer links", "Organize footer links by section and control their destination, order, visibility, and publication state.")}{renderContentEditor("LANDING_COPY", "Landing page content", "Store editable hero and section copy in one place for future landing-page blocks and campaigns.")}</Panel>;
}

function PlatformCategoriesView() {
  const [rows, setRows] = useState<PlatformCategory[]>([]);
  const [name, setName] = useState("");
  const [classification, setClassification] = useState("Cuisine");
  const [description, setDescription] = useState("");
  const [displayOrder, setDisplayOrder] = useState(0);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [state, setState] = useState("Loading…");
  const load = useCallback(async () => { try { setState("Loading…"); setRows(await adminPlatformApiService.categories()); setState("Saved"); } catch (e) { setError(e instanceof Error ? e.message : "Unable to load categories."); setState("Could not load"); } }, []);
  useEffect(() => { void load(); }, [load]);
  const update = async (row: PlatformCategory, changes: Partial<PlatformCategory>) => { setState("Saving…"); try { const next = await adminPlatformApiService.updateCategory(row.id, changes); setRows((current) => current.map((item) => item.id === next.id ? next : item)); setState("Saved"); } catch (e) { setError(e instanceof Error ? e.message : "Category update failed."); setState("Update failed"); } };
  const create = async () => { if (!name.trim() || !classification.trim()) { setError("Name and classification are required."); return; } setState("Creating…"); try { const next = await adminPlatformApiService.createCategory({ name: name.trim(), classification: classification.trim(), description: description.trim() || null, displayOrder, active: true }); setRows((current) => [...current, next]); setName(""); setDescription(""); setDisplayOrder(0); setState("Draft saved"); } catch (e) { setError(e instanceof Error ? e.message : "Create failed."); setState("Create failed"); } };
  const visibleRows = rows.filter((row) => `${row.name} ${row.classification} ${row.description ?? ""}`.toLowerCase().includes(filter.toLowerCase()));
  return <Panel eyebrow="GLOBAL TAXONOMY" title="Categories that shape discovery" mode="LIVE / PERSISTED" className={styles.categoriesPanel}><div className={styles.configIntro}><div><p>Define the controlled vocabulary used across restaurant discovery, menus, and platform reporting.</p><span>Edit the label, description, ordering, and availability without changing the category identity.</span></div><strong>{state}</strong></div><div className={styles.categoryStats}><div><strong>{rows.length}</strong><span>Total categories</span></div><div><strong>{rows.filter((row) => row.active).length}</strong><span>Visible to customers</span></div><div><strong>{new Set(rows.map((row) => row.classification)).size}</strong><span>Classifications</span></div></div><section className={styles.categoryCreate}><div className={styles.sectionTitle}><div><p className={styles.eyebrow}>CREATE CATEGORY</p><h3>Add a discovery category</h3></div><span>New records are active by default.</span></div><div className={styles.formGrid}><label>Name<input placeholder="e.g. North Indian" value={name} onChange={(e) => setName(e.target.value)} /></label><label>Classification<select value={classification} onChange={(e) => setClassification(e.target.value)}><option>Cuisine</option><option>Dietary</option><option>Business type</option><option>Collection</option></select></label><label>Description<input placeholder="Short explanation for editors" value={description} onChange={(e) => setDescription(e.target.value)} /></label><label>Display order<input type="number" min={0} value={displayOrder} onChange={(e) => setDisplayOrder(Number(e.target.value))} /></label></div><button className={styles.categoryPrimary} type="button" onClick={() => void create()}>Add category</button></section><div className={styles.categoryToolbar}><label>Search categories<input aria-label="Search categories" placeholder="Search name, classification, or description" value={filter} onChange={(e) => setFilter(e.target.value)} /></label><button type="button" onClick={() => void load()}>Refresh</button></div><div className={styles.categoryList}><div className={styles.categoryListHead}><span>Category</span><span>Classification</span><span>Description</span><span>Order</span><span>Visibility</span></div>{visibleRows.map((row) => <div className={styles.categoryRow} key={row.id}><div><strong>{row.name}</strong><small>{row.id}</small></div><input aria-label={`Classification for ${row.name}`} value={row.classification} onChange={(e) => setRows((current) => current.map((item) => item.id === row.id ? { ...item, classification: e.target.value } : item))} onBlur={(e) => void update(row, { classification: e.target.value })} /><input aria-label={`Description for ${row.name}`} value={row.description ?? ""} placeholder="Add description" onChange={(e) => setRows((current) => current.map((item) => item.id === row.id ? { ...item, description: e.target.value } : item))} onBlur={(e) => void update(row, { description: e.target.value })} /><input aria-label={`Display order for ${row.name}`} type="number" min={0} value={row.displayOrder} onChange={(e) => setRows((current) => current.map((item) => item.id === row.id ? { ...item, displayOrder: Number(e.target.value) } : item))} onBlur={(e) => void update(row, { displayOrder: Number(e.target.value) })} /><select aria-label={`Visibility for ${row.name}`} value={row.active ? "visible" : "hidden"} onChange={(e) => void update(row, { active: e.target.value === "visible" })}><option value="visible">Visible</option><option value="hidden">Hidden</option></select></div>)}</div>{!visibleRows.length ? <p className={styles.note}>No categories match this search.</p> : null}{error ? <p className={styles.note} role="status">{error}</p> : null}<p className={styles.note}>Category definitions use display order and visibility controls so public taxonomy can be curated without deleting historical records.</p></Panel>;
}

function PlatformFeesView({ tax = false }: { tax?: boolean }) {
  const [rows, setRows] = useState<PlatformRule[]>([]);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<"FIXED" | "PERCENT">("PERCENT");
  const [value, setValue] = useState(0);
  const [applicability, setApplicability] = useState(tax ? "SUBTOTAL_AFTER_DISCOUNT" : "ALL");
  const [startsAt, setStartsAt] = useState(new Date().toISOString().slice(0, 10));
  const [endsAt, setEndsAt] = useState("");
  const [priority, setPriority] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [status, setStatus] = useState("Loading…");
  const load = useCallback(async () => {
    try {
      const persisted = tax ? await adminPlatformApiService.taxRules() : await adminPlatformApiService.feeRules();
      setRows(persisted);
      setStatus("Saved");
    } catch (error) {
      setRows([]);
      setStatus(error instanceof Error ? error.message : "Unable to load rules.");
    }
  }, [tax]);
  useEffect(() => { void load(); }, [load]);
  const create = async () => {
    if (!name.trim() || !Number.isInteger(value) || value < 0) {
      setStatus("Enter a rule name and a valid non-negative value.");
      return;
    }
    setStatus("Saving draft…");
    try {
      const payload = {
        name: name.trim(),
        kind,
        ...(kind === "FIXED" ? { amountMinor: value } : { rateBasisPoints: value }),
        applicability,
        startsAt: new Date(`${startsAt}T00:00:00`).toISOString(),
        endsAt: endsAt ? new Date(`${endsAt}T23:59:59`).toISOString() : null,
        priority,
        active: false,
      };
      const next = tax
        ? await adminPlatformApiService.createTaxRule(payload)
        : await adminPlatformApiService.createFeeRule(payload);
      setRows((current) => [next, ...current]);
      setName("");
      setValue(0);
      setEndsAt("");
      setPriority(0);
      setStatus("Draft saved");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Unable to save rule.");
    }
  };
  const displayValue = (row: PlatformRule) =>
    row.kind === "FIXED" ? "₹" + (row.amountMinor ?? 0) / 100 : (row.rateBasisPoints ?? 0) / 100 + "%";
  const beginEdit = (row: PlatformRule) => { setEditingId(row.id); setName(row.name); setKind(row.kind); setValue(row.kind === "FIXED" ? row.amountMinor ?? 0 : row.rateBasisPoints ?? 0); setApplicability(row.applicability); setStartsAt(row.startsAt.slice(0, 10)); setEndsAt(row.endsAt?.slice(0, 10) ?? ""); setPriority(row.priority); };
  const saveEdit = async (row: PlatformRule) => { setStatus("Saving rule…"); try { const payload = { name: name.trim(), kind, ...(kind === "FIXED" ? { amountMinor: value, rateBasisPoints: null } : { amountMinor: null, rateBasisPoints: value }), applicability, startsAt: new Date(`${startsAt}T00:00:00`).toISOString(), endsAt: endsAt ? new Date(`${endsAt}T23:59:59`).toISOString() : null, priority, active: row.active }; const next = tax ? await adminPlatformApiService.updateTaxRule(row.id, payload) : await adminPlatformApiService.updateFeeRule(row.id, payload); setRows((current) => current.map((item) => item.id === next.id ? next : item)); setEditingId(null); setStatus("Saved"); } catch (error) { setStatus(error instanceof Error ? error.message : "Unable to save rule."); } };
  const startNewRule = () => {
    setEditingId(null);
    setName("");
    setKind(tax ? "PERCENT" : "PERCENT");
    setValue(0);
    setApplicability(tax ? "SUBTOTAL_AFTER_DISCOUNT" : "ALL");
    setStartsAt(new Date().toISOString().slice(0, 10));
    setEndsAt("");
    setPriority(0);
    setStatus("Ready for a new draft");
  };
  const toggleActive = async (row: PlatformRule) => { setStatus("Updating status…"); try { const payload = { name: row.name, kind: row.kind, amountMinor: row.amountMinor, rateBasisPoints: row.rateBasisPoints, applicability: row.applicability, startsAt: row.startsAt, endsAt: row.endsAt, priority: row.priority, active: !row.active }; const next = tax ? await adminPlatformApiService.updateTaxRule(row.id, payload) : await adminPlatformApiService.updateFeeRule(row.id, payload); setRows((current) => current.map((item) => item.id === next.id ? next : item)); setStatus("Saved"); } catch (error) { setStatus(error instanceof Error ? error.message : "Unable to update status."); } };
  return (
    <Panel eyebrow={tax ? "TAX POLICY" : "FEE RULES"} title={tax ? "Tax rules you can trust" : "Fees that stay transparent"} mode="LIVE / PERSISTED" className={styles.feesPanel}>
      <div className={styles.ruleNotice}>
        <div><strong>{tax ? "Taxes are applied to the configured base." : "Fees are platform policy, not merchant settlement."}</strong><span>{tax ? "Define the rate, calculation base, and effective window. Validate with your tax advisor before publishing." : "Define fixed or percentage charges, then activate only after reviewing the customer impact."}</span></div>
        <div className={styles.ruleNoticeActions}>
          <Link href="/admin/finance/settlements">Open settlement readiness →</Link>
        </div>
      </div>
      <div className={styles.ruleStats}><div><strong>{rows.length}</strong><span>Total rules</span></div><div><strong>{rows.filter((row) => row.active).length}</strong><span>Active now</span></div><div><strong>{rows.filter((row) => !row.active).length}</strong><span>Draft / paused</span></div></div>
      <div className={styles.ruleCreate}>
        <label>Rule name<input aria-label="Rule name" placeholder={tax ? "GST on delivery" : "Platform service fee"} value={name} onChange={(event) => setName(event.target.value)} /></label>
        <label>Calculation<select aria-label="Rule type" value={kind} onChange={(event) => setKind(event.target.value as "FIXED" | "PERCENT")}><option value="PERCENT">Percentage</option><option value="FIXED">Fixed minor units</option></select></label>
        <label>{kind === "PERCENT" ? "Rate (basis points)" : "Amount (minor units)"}<input aria-label="Rule value" type="number" min={0} step={1} value={value} onChange={(event) => setValue(Number(event.target.value))} /></label>
        <label>Applies to<input aria-label="Applicability" value={applicability} onChange={(event) => setApplicability(event.target.value)} /></label>
        <label>Starts<input aria-label="Starts at" type="date" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} /></label>
        <label>Ends (optional)<input aria-label="Ends at" type="date" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} /></label>
        <label>Priority<input aria-label="Priority" type="number" min={0} value={priority} onChange={(event) => setPriority(Number(event.target.value))} /></label>
        <button className={styles.addRuleButton} type="button" onClick={startNewRule}>+ Add {tax ? "tax" : "fee"} option</button>
        <button type="button" onClick={() => void (editingId ? saveEdit(rows.find((row) => row.id === editingId) as PlatformRule) : create())}>{editingId ? "Save changes" : "Save draft"}</button>
        {editingId ? <button className={styles.cancelRule} type="button" onClick={() => setEditingId(null)}>Cancel</button> : null}
      </div>
      <p className={styles.note}>{status} · New rules are drafts and never affect checkout until activated.</p>
      <div className={styles.tableWrap}><table className={styles.rulesTable}><thead><tr><th>Rule</th><th>Value</th><th>Applies to</th><th>Effective window</th><th>Status</th><th>Actions</th></tr></thead><tbody>{rows.length ? rows.map((row) => <tr key={row.id}><td><strong>{row.name}</strong><small>{row.kind === "PERCENT" ? "Percentage" : "Fixed amount"}</small></td><td>{displayValue(row)}</td><td>{row.applicability.replaceAll("_", " ")}</td><td>{new Date(row.startsAt).toLocaleDateString()} – {row.endsAt ? new Date(row.endsAt).toLocaleDateString() : "Open ended"}</td><td><span className={`${styles.ruleStatus} ${row.active ? styles.ruleStatusActive : styles.ruleStatusDraft}`}>{row.active ? "Active" : "Draft"}</span></td><td><div className={styles.ruleActions}><button type="button" onClick={() => beginEdit(row)}>Edit</button><button type="button" onClick={() => void toggleActive(row)}>{row.active ? "Pause" : "Activate"}</button></div></td></tr>) : <tr><td colSpan={6}>No persisted rules yet.</td></tr>}</tbody></table></div>
    </Panel>
  );
}

function ServiceZonesView() {
  const session = useAuthSession();
  const [zones, setZones] = useState<ServiceZone[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [geocoding, setGeocoding] = useState<Set<string>>(new Set());

  const [createName, setCreateName] = useState("");
  const [createCity, setCreateCity] = useState("");
  const [createRadiusKm, setCreateRadiusKm] = useState(12);
  const [createCoordinate, setCreateCoordinate] = useState<ServiceZoneCoordinate | null>(null);
  const [createGeocoding, setCreateGeocoding] = useState(false);

  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editCity, setEditCity] = useState("");
  const [editRadiusKm, setEditRadiusKm] = useState(12);
  const [editActive, setEditActive] = useState(true);
  const [editCoordinate, setEditCoordinate] = useState<ServiceZoneCoordinate | null>(null);
  const [editGeocoding, setEditGeocoding] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await adminPlatformApiService.zones();
      setZones(data);
      const firstZone = data[0];
      if (firstZone && !selectedZoneId) {
        setSelectedZoneId(firstZone.id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load service zones.");
    } finally {
      setLoading(false);
    }
  }, [selectedZoneId]);

  useEffect(() => {
    if (session.status === "SIGNED_IN") {
      void load();
    } else if (session.status === "SIGNED_OUT") {
      setLoading(false);
      setError("Sign in with a Platform Admin account.");
    }
  }, [load, session.status]);

  const geocodeCityForZone = useCallback(async (city: string): Promise<ServiceZoneCoordinate | null> => {
    const { geocodeCity, getKnownCityCoordinates } = await import("@/services/geocoding");
    const known = getKnownCityCoordinates(city);
    if (known) return known;
    const result = await geocodeCity(city);
    return result ? { latitude: result.latitude, longitude: result.longitude } : null;
  }, []);

  const handleCreateGeocode = useCallback(async () => {
    if (!createCity.trim()) return;
    setCreateGeocoding(true);
    const coordinate = await geocodeCityForZone(createCity);
    setCreateCoordinate(coordinate);
    setCreateGeocoding(false);
    if (!coordinate) {
      setMessage(`Could not geocode "${createCity}". You can manually enter coordinates.`);
    } else {
      setMessage(`Geocoded "${createCity}" to ${coordinate.latitude.toFixed(4)}, ${coordinate.longitude.toFixed(4)}`);
    }
  }, [createCity, geocodeCityForZone]);

  const handleEditGeocode = useCallback(async () => {
    if (!editCity.trim()) return;
    setEditGeocoding(true);
    const coordinate = await geocodeCityForZone(editCity);
    setEditCoordinate(coordinate);
    setEditGeocoding(false);
    if (!coordinate) {
      setMessage(`Could not geocode "${editCity}". You can manually enter coordinates.`);
    } else {
      setMessage(`Geocoded "${editCity}" to ${coordinate.latitude.toFixed(4)}, ${coordinate.longitude.toFixed(4)}`);
    }
  }, [editCity, geocodeCityForZone]);

  const handleCreate = useCallback(async () => {
    if (!createName.trim() || !createCity.trim()) {
      setMessage("Zone name and city are required.");
      return;
    }
    setMessage("Creating zone…");
    try {
      await adminPlatformApiService.createZone({
        name: createName,
        city: createCity,
        radiusKm: createRadiusKm,
        active: true,
        latitude: createCoordinate?.latitude ?? null,
        longitude: createCoordinate?.longitude ?? null,
      });
      setCreateName("");
      setCreateCity("");
      setCreateRadiusKm(12);
      setCreateCoordinate(null);
      setMessage("Zone created successfully.");
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Create failed.");
    }
  }, [createName, createCity, createRadiusKm, load]);

  const startEdit = useCallback((zone: ServiceZone) => {
    setEditingZoneId(zone.id);
    setEditName(zone.name);
    setEditCity(zone.city);
    setEditRadiusKm(zone.radiusKm);
    setEditActive(zone.active);
    setEditCoordinate(zone.coordinate ?? null);
    setSelectedZoneId(zone.id);
    setMessage("");
  }, []);

  const handleUpdate = useCallback(async () => {
    if (!editingZoneId) return;
    if (!editName.trim() || !editCity.trim()) {
      setMessage("Zone name and city are required.");
      return;
    }
    setMessage("Saving changes…");
    try {
      await adminPlatformApiService.updateZone(editingZoneId, {
        name: editName,
        city: editCity,
        radiusKm: editRadiusKm,
        active: editActive,
        latitude: editCoordinate?.latitude ?? null,
        longitude: editCoordinate?.longitude ?? null,
      });
      setEditingZoneId(null);
      setMessage("Zone updated successfully.");
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Update failed.");
    }
  }, [editingZoneId, editName, editCity, editRadiusKm, editActive, load]);

  const handleCancelEdit = useCallback(() => {
    setEditingZoneId(null);
    setEditName("");
    setEditCity("");
    setEditRadiusKm(12);
    setEditActive(true);
    setEditCoordinate(null);
    setMessage("");
  }, []);

  const handleToggleActive = useCallback(async (zone: ServiceZone) => {
    setMessage(`${zone.active ? "Deactivating" : "Activating"} zone…`);
    try {
      await adminPlatformApiService.updateZone(zone.id, { active: !zone.active });
      setMessage(`Zone ${!zone.active ? "activated" : "deactivated"}.`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Action failed.");
    }
  }, [load]);

  const handleDelete = useCallback(async (zone: ServiceZone) => {
    if (!confirm(`Delete service zone "${zone.name}"? This action cannot be undone.`)) return;
    setMessage("Deleting zone…");
    try {
      await adminPlatformApiService.updateZone(zone.id, { active: false });
      if (selectedZoneId === zone.id) setSelectedZoneId(null);
      setMessage("Zone deactivated (soft delete).");
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Delete failed.");
    }
  }, [selectedZoneId, load]);

  const handleMapCoordinateSelect = useCallback((zoneId: string, coordinate: ServiceZoneCoordinate) => {
    if (editingZoneId === zoneId) {
      setEditCoordinate(coordinate);
      setMessage(`Selected coordinate: ${coordinate.latitude.toFixed(6)}, ${coordinate.longitude.toFixed(6)}`);
    }
  }, [editingZoneId]);

  const handleMapClick = useCallback(
    (coordinate: ServiceZoneCoordinate) => {
      if (!editingZoneId) {
        setCreateCoordinate(coordinate);
        setMessage(`Selected coordinate: ${coordinate.latitude.toFixed(6)}, ${coordinate.longitude.toFixed(6)}`);
      }
    },
    [editingZoneId],
  );

  const selectedZone = zones.find((z) => z.id === selectedZoneId) ?? null;
  const mapZones = zones;

  if (loading) {
    return (
      <Panel eyebrow="PLATFORM COVERAGE" title="Service zones" mode="LIVE / PERSISTED">
        <p className={styles.note}>Loading authoritative zone data…</p>
      </Panel>
    );
  }

  return (
    <Panel eyebrow="PLATFORM COVERAGE" title="Service zones" mode="LIVE / PERSISTED">
      <div className="service-zones-layout">
        <div className="service-zones-map-panel">
          <ServiceZoneMap
            zones={mapZones}
            selectedZoneId={selectedZoneId ?? undefined}
            onZoneSelect={(zoneId) => {
              setSelectedZoneId(zoneId);
            }}
            onMapClick={editingZoneId ? undefined : handleMapClick}
            editMode={!!editingZoneId}
            editingZoneId={editingZoneId ?? undefined}
            onCoordinateSelect={handleMapCoordinateSelect}
            height={520}
            label="Service zones coverage map"
          />
          {zones.length > 0 && zones.every((z) => !z.coordinate) && (
            <p className={styles.note} style={{ marginTop: 12, padding: 12, background: "var(--admin-elevated)", borderRadius: 8 }}>
              No zones have coordinates yet. Enter a city name and click "Geocode" to auto-populate coordinates,
              or click on the map while editing to select a center point.
            </p>
          )}
        </div>

        <div className="service-zones-side-panel">
          {editingZoneId ? (
            <ZoneEditPanel
              zone={zones.find((z) => z.id === editingZoneId)!}
              name={editName}
              setName={setEditName}
              city={editCity}
              setCity={setEditCity}
              radiusKm={editRadiusKm}
              setRadiusKm={setEditRadiusKm}
              active={editActive}
              setActive={setEditActive}
              coordinate={editCoordinate}
              setCoordinate={setEditCoordinate}
              geocoding={editGeocoding}
              onGeocode={handleEditGeocode}
              onSave={handleUpdate}
              onCancel={handleCancelEdit}
            />
          ) : selectedZone ? (
            <ZoneDetailPanel
              zone={selectedZone}
              onEdit={startEdit}
              onToggleActive={handleToggleActive}
              onDelete={handleDelete}
            />
          ) : (
            <ZoneCreatePanel
              name={createName}
              setName={setCreateName}
              city={createCity}
              setCity={setCreateCity}
              radiusKm={createRadiusKm}
              setRadiusKm={setCreateRadiusKm}
              coordinate={createCoordinate}
              setCoordinate={setCreateCoordinate}
              geocoding={createGeocoding}
              onGeocode={handleCreateGeocode}
              onCreate={handleCreate}
            />
          )}
        </div>
      </div>

      <div className="service-zones-table-panel">
        <div className={styles.tableWrap}>
          <table>
            <thead>
              <tr>
                {["Zone", "City", "Geofencing", "Status", "Coordinates", "Action"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {zones.map((zone) => (
                <tr
                  key={zone.id}
                  onClick={() => setSelectedZoneId(zone.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") setSelectedZoneId(zone.id);
                  }}
                  style={{ background: zone.id === selectedZoneId ? "rgba(33, 134, 83, 0.05)" : "", cursor: "pointer" }}
                  tabIndex={0}
                >
                  <td>{zone.id === selectedZoneId ? `► ${zone.name}` : zone.name}</td>
                  <td>{zone.city}</td>
                  <td>{`${zone.radiusKm} km`}</td>
                  <td>
                    <span style={{
                      padding: "2px 8px",
                      borderRadius: "999px",
                      fontSize: 11,
                      fontWeight: 600,
                      background: zone.active ? "rgba(33, 134, 83, 0.15)" : "rgba(124, 134, 125, 0.15)",
                      color: zone.active ? "#218653" : "#7C867D",
                    }}>
                      {zone.active ? "ACTIVE" : "INACTIVE"}
                    </span>
                  </td>
                  <td>
                    {zone.coordinate
                      ? `${zone.coordinate.latitude.toFixed(4)}, ${zone.coordinate.longitude.toFixed(4)}`
                      : "—"}
                  </td>
                  <td>
                    {zone.id === editingZoneId ? (
                      <span style={{ color: "var(--admin-muted)", fontSize: 11 }}>Editing…</span>
                    ) : (
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            startEdit(zone);
                          }}
                          style={{
                            background: "transparent",
                            border: "1px solid var(--admin-green)",
                            color: "var(--admin-green)",
                            padding: "4px 8px",
                            borderRadius: 4,
                            cursor: "pointer",
                            fontSize: 11,
                          }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            event.stopPropagation();
                            void handleToggleActive(zone);
                          }}
                          style={{
                            background: zone.active ? "transparent" : "var(--admin-green)",
                            border: "1px solid var(--admin-green)",
                            color: zone.active ? "var(--admin-green)" : "#06150e",
                            padding: "4px 8px",
                            borderRadius: 4,
                            cursor: "pointer",
                            fontSize: 11,
                          }}
                        >
                          {zone.active ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!zones.length && (
          <p className={styles.note}>
            No service zones configured. Create your first zone using the form.
          </p>
        )}
      </div>

      {(error || message) && (
        <p className={styles.note} role="status" style={{ color: error ? "var(--admin-warm)" : "var(--admin-green)" }}>
          {error || message}
        </p>
      )}
    </Panel>
  );
}

function ZoneCreatePanel({
  name,
  setName,
  city,
  setCity,
  radiusKm,
  setRadiusKm,
  coordinate,
  setCoordinate,
  geocoding,
  onGeocode,
  onCreate,
}: {
  name: string;
  setName: (v: string) => void;
  city: string;
  setCity: (v: string) => void;
  radiusKm: number;
  setRadiusKm: (v: number) => void;
  coordinate: ServiceZoneCoordinate | null;
  setCoordinate: (v: ServiceZoneCoordinate | null) => void;
  geocoding: boolean;
  onGeocode: () => void;
  onCreate: () => void;
}) {
  return (
    <div className="service-zones-form-panel">
      <h3 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 600 }}>Create Zone</h3>
      <div className={styles.formGrid}>
        <label>
          Zone name
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g., Central Bangalore" />
        </label>
        <label>
          City
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g., Bangalore" />
        </label>
        <label>
          Geofencing radius (km)
          <input type="number" min={1} max={100} value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} />
        </label>
        <label>
          Coordinates
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
            <input
              type="text"
              placeholder="Lat, Lng (auto-filled by geocode)"
              value={coordinate ? `${coordinate.latitude.toFixed(6)}, ${coordinate.longitude.toFixed(6)}` : ""}
              onChange={(e) => {
                const parts = e.target.value.split(",").map((s) => parseFloat(s.trim()));
                if (parts.length >= 2) {
                  const lat = parts[0] ?? NaN;
                  const lng = parts[1] ?? NaN;
                  if (!isNaN(lat) && !isNaN(lng)) {
                    setCoordinate({ latitude: lat, longitude: lng });
                  }
                }
              }}
              style={{ flex: 1, minWidth: 200 }}
            />
            <button type="button" onClick={onGeocode} disabled={geocoding || !city.trim()}>
              {geocoding ? "Geocoding…" : "Geocode City"}
            </button>
            {coordinate && (
              <button type="button" onClick={() => setCoordinate(null)} style={{ background: "var(--admin-elevated)", borderColor: "var(--admin-border)" }}>
                Clear
              </button>
            )}
          </div>
        </label>
      </div>
      <div className={styles.actions}>
        <button type="button" onClick={onCreate} disabled={!name.trim() || !city.trim()}>
          Create Zone
        </button>
      </div>
      {coordinate && (
        <p className={styles.note} style={{ marginTop: 12 }}>
          Center: {coordinate.latitude.toFixed(6)}, {coordinate.longitude.toFixed(6)} · Geofencing: {radiusKm} km
        </p>
      )}
    </div>
  );
}

function ZoneDetailPanel({
  zone,
  onEdit,
  onToggleActive,
  onDelete,
}: {
  zone: ServiceZone;
  onEdit: (zone: ServiceZone) => void;
  onToggleActive: (zone: ServiceZone) => void;
  onDelete: (zone: ServiceZone) => void;
}) {
  return (
    <div className="service-zones-form-panel">
      <h3 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 600 }}>{zone.name}</h3>
      <div className={styles.detailRows}>
        <p><span>City</span><strong>{zone.city}</strong></p>
        <p><span>Geofencing radius</span><strong>{zone.radiusKm} km</strong></p>
        <p><span>Status</span><strong>{zone.active ? "ACTIVE" : "INACTIVE"}</strong></p>
        {zone.coordinate && (
          <p><span>Center</span><strong>{zone.coordinate.latitude.toFixed(6)}, {zone.coordinate.longitude.toFixed(6)}</strong></p>
        )}
        <p><span>ID</span><strong>{zone.id}</strong></p>
      </div>
      <div className={styles.actions} style={{ marginTop: 16, display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={() => onEdit(zone)}>Edit</button>
        <button type="button" onClick={() => onToggleActive(zone)} style={{ background: zone.active ? "transparent" : "var(--admin-green)", color: zone.active ? "var(--admin-green)" : "#06150e", borderColor: "var(--admin-green)" }}>
          {zone.active ? "Deactivate" : "Activate"}
        </button>
        {zone.active ? (
          <button type="button" onClick={() => onDelete(zone)} style={{ background: "transparent", borderColor: "var(--admin-warm)", color: "var(--admin-warm)" }}>
            Deactivate (Soft Delete)
          </button>
        ) : null}
      </div>
    </div>
  );
}

function ZoneEditPanel({
  zone,
  name,
  setName,
  city,
  setCity,
  radiusKm,
  setRadiusKm,
  active,
  setActive,
  coordinate,
  setCoordinate,
  geocoding,
  onGeocode,
  onSave,
  onCancel,
}: {
  zone: ServiceZone;
  name: string;
  setName: (v: string) => void;
  city: string;
  setCity: (v: string) => void;
  radiusKm: number;
  setRadiusKm: (v: number) => void;
  active: boolean;
  setActive: (v: boolean) => void;
  coordinate: ServiceZoneCoordinate | null;
  setCoordinate: (v: ServiceZoneCoordinate | null) => void;
  geocoding: boolean;
  onGeocode: () => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="service-zones-form-panel">
      <h3 style={{ margin: "0 0 16px", fontSize: 16, fontWeight: 600 }}>Edit Zone</h3>
      <div className={styles.formGrid}>
        <label>
          Zone name
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          City
          <input value={city} onChange={(e) => setCity(e.target.value)} />
        </label>
        <label>
          Geofencing radius (km)
          <input type="number" min={1} max={100} value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))} />
        </label>
        <label>
          Status
          <select value={active ? "active" : "inactive"} onChange={(e) => setActive(e.target.value === "active")}>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </label>
        <label>
          Coordinates
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "end" }}>
            <input
              type="text"
              placeholder="Lat, Lng"
              value={coordinate ? `${coordinate.latitude.toFixed(6)}, ${coordinate.longitude.toFixed(6)}` : ""}
              onChange={(e) => {
                const parts = e.target.value.split(",").map((s) => parseFloat(s.trim()));
                if (parts.length >= 2) {
                  const lat = parts[0] ?? NaN;
                  const lng = parts[1] ?? NaN;
                  if (!isNaN(lat) && !isNaN(lng)) {
                    setCoordinate({ latitude: lat, longitude: lng });
                  }
                }
              }}
              style={{ flex: 1, minWidth: 200 }}
            />
            <button type="button" onClick={onGeocode} disabled={geocoding || !city.trim()}>
              {geocoding ? "Geocoding…" : "Geocode City"}
            </button>
            <button type="button" onClick={() => setCoordinate(null)} style={{ background: "var(--admin-elevated)", borderColor: "var(--admin-border)" }}>
              Clear
            </button>
          </div>
        </label>
      </div>
      <div className={styles.actions} style={{ marginTop: 16 }}>
        <button type="button" onClick={onSave}>Save Changes</button>
        <button type="button" onClick={onCancel} style={{ background: "transparent", borderColor: "var(--admin-border)", color: "var(--admin-secondary)" }}>
          Cancel
        </button>
      </div>
      {coordinate && (
        <p className={styles.note} style={{ marginTop: 12 }}>
          Center: {coordinate.latitude.toFixed(6)}, {coordinate.longitude.toFixed(6)} · Geofencing: {radiusKm} km
        </p>
      )}
      <p className={styles.note} style={{ marginTop: 12, fontSize: 11 }}>
        Tip: Click on the map to select a center coordinate for this zone.
      </p>
    </div>
  );
}

function PlatformOffersView() {
  const date = (offset: number) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
  const emptyDraft = { title: "", description: "", discountPercent: "", discountMinor: "", couponCode: "", bannerText: "", startsAt: date(0), endsAt: date(7), displayPriority: "0", active: false, published: false };
  const [rows, setRows] = useState<PlatformOffer[]>([]);
  const [draft, setDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [state, setState] = useState("Loading offers…");
  const load = useCallback(async () => {
    try { setRows(await adminPlatformApiService.offers()); setState("Ready"); }
    catch (e) { setState(e instanceof Error ? e.message : "Unable to load offers."); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const setField = (field: keyof typeof emptyDraft, value: string | boolean) => setDraft((current) => ({ ...current, [field]: value }));
  const edit = (row: PlatformOffer) => setDraft({ title: row.title, description: row.description ?? "", discountPercent: row.discountPercent?.toString() ?? "", discountMinor: row.discountMinor?.toString() ?? "", couponCode: row.couponCode ?? "", bannerText: row.bannerText ?? "", startsAt: row.startsAt.slice(0, 10), endsAt: row.endsAt.slice(0, 10), displayPriority: "0", active: row.active, published: false });
  const save = async () => {
    if (!draft.title.trim()) { setState("Add an offer title before saving."); return; }
    setState(editingId ? "Saving changes…" : "Creating draft…");
    const payload = { title: draft.title.trim(), description: draft.description.trim() || undefined, discountPercent: draft.discountPercent ? Number(draft.discountPercent) : undefined, discountMinor: draft.discountMinor ? Number(draft.discountMinor) : undefined, couponCode: draft.couponCode.trim().toUpperCase() || undefined, bannerText: draft.bannerText.trim() || undefined, startsAt: new Date(`${draft.startsAt}T00:00:00`).toISOString(), endsAt: new Date(`${draft.endsAt}T23:59:59`).toISOString(), displayPriority: Number(draft.displayPriority) || 0, active: draft.active, published: draft.published };
    try { if (editingId) await adminPlatformApiService.updateOffer(editingId, payload); else await adminPlatformApiService.createOffer(payload); setEditingId(null); setDraft(emptyDraft); await load(); setState("Saved"); }
    catch (e) { setState(e instanceof Error ? e.message : "Offer could not be saved."); }
  };
  const filtered = rows.filter((row) => `${row.title} ${row.couponCode ?? ""} ${row.description ?? ""}`.toLowerCase().includes(filter.toLowerCase()));
  return <Panel eyebrow="PLATFORM-WIDE OFFERS" title="Offer studio" mode="LIVE / PERSISTED" className={styles.offersPanel}>
    <div className={styles.offerIntro}><div><p>Create, schedule, and publish platform campaigns from one workspace.</p><span>Drafts never affect checkout until they are explicitly activated and published.</span></div><strong>{rows.length} campaigns</strong></div>
    <section className={styles.offerComposer}><div className={styles.sectionTitle}><div><p className={styles.eyebrow}>{editingId ? "EDIT CAMPAIGN" : "CREATE CAMPAIGN"}</p><h3>{editingId ? "Update this offer" : "Build a new offer"}</h3></div><button className={styles.offerSecondary} type="button" onClick={() => { setEditingId(null); setDraft(emptyDraft); }}>Clear</button></div>
      <div className={styles.offerFormGrid}><label>Offer title<input value={draft.title} onChange={(e) => setField("title", e.target.value)} placeholder="e.g. Weekend food festival" /></label><label>Coupon code<input value={draft.couponCode} onChange={(e) => setField("couponCode", e.target.value)} placeholder="WEEKEND20" /></label><label>Description<textarea value={draft.description} onChange={(e) => setField("description", e.target.value)} placeholder="Short customer-facing explanation" /></label><label>Banner text<input value={draft.bannerText} onChange={(e) => setField("bannerText", e.target.value)} placeholder="20% off this weekend" /></label><label>Discount percentage<input type="number" min="0" max="100" value={draft.discountPercent} onChange={(e) => setField("discountPercent", e.target.value)} placeholder="20" /></label><label>Fixed discount (minor units)<input type="number" min="0" value={draft.discountMinor} onChange={(e) => setField("discountMinor", e.target.value)} placeholder="5000 = ₹50" /></label><label>Starts<input type="date" value={draft.startsAt} onChange={(e) => setField("startsAt", e.target.value)} /></label><label>Ends<input type="date" value={draft.endsAt} onChange={(e) => setField("endsAt", e.target.value)} /></label></div>
      <div className={styles.offerChecks}><label><input type="checkbox" checked={draft.active} onChange={(e) => setField("active", e.target.checked)} /> Active</label><label><input type="checkbox" checked={draft.published} onChange={(e) => setField("published", e.target.checked)} /> Published to customers</label></div><button className={styles.offerPrimary} type="button" onClick={() => void save()}>{editingId ? "Save offer changes" : "Create draft offer"}</button>
    </section>
    <div className={styles.offerToolbar}><label>Search campaigns<input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Search title, code, or description" /></label><button className={styles.offerSecondary} type="button" onClick={() => void load()}>Refresh campaigns</button></div>
    <div className={styles.offerList}>{filtered.map((row) => <article className={styles.offerCard} key={row.id}><div className={styles.offerCardMain}><div><span className={styles.offerStatus}>{row.active ? "ACTIVE" : "DRAFT"}</span><h3>{row.title}</h3><p>{row.description || "No description added yet."}</p></div><strong>{row.discountPercent ? `${row.discountPercent}% off` : row.discountMinor ? `₹${(row.discountMinor / 100).toFixed(0)} off` : "No discount set"}</strong></div><div className={styles.offerCardMeta}><span>{row.couponCode || "No coupon code"}</span><span>{new Date(row.startsAt).toLocaleDateString()} – {new Date(row.endsAt).toLocaleDateString()}</span><button className={styles.offerSecondary} type="button" onClick={() => { setEditingId(row.id); edit(row); }}>Edit offer</button></div></article>)}</div>
    {!filtered.length ? <p className={styles.note}>No campaigns match this search.</p> : null}<p className={styles.note}>{state}</p><p className={styles.note}>Offers remain governed by the platform discount and redemption rules before being used in checkout.</p>
  </Panel>;
}

function RestaurantManagementView() {
  const session = useAuthSession();
  const [restaurants, setRestaurants] = useState<PartnerRestaurant[]>([]);
  const [changes, setChanges] = useState<RestaurantPartnerChange[]>([]);
  const [filter, setFilter] = useState("");
  const [state, setState] = useState("Loading restaurant data…");
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [selectedChange, setSelectedChange] = useState<RestaurantPartnerChange | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<AdminRestaurantDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      const [nextRestaurants, nextChanges] = await Promise.all([
        adminRestaurantApiService.list(),
        adminRestaurantApiService.changes(),
      ]);
      const partnerChanges = nextChanges.filter((change) => change.actorRole === "MERCHANT");
      setRestaurants(nextRestaurants);
      setChanges(partnerChanges);
      setState(nextRestaurants.length || partnerChanges.length ? "Live · updated just now" : "No restaurant records or changes yet.");
    } catch (error) {
      setRestaurants([]);
      setChanges([]);
      setState(error instanceof Error ? error.message : "Restaurant data could not be loaded.");
    }
  }, []);

  useEffect(() => {
    if (session.status === "SIGNED_IN") void load();
    const timer = window.setInterval(() => {
      if (session.status === "SIGNED_IN") void load();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [load, session.status]);

  const visibleRestaurants = restaurants.filter((restaurant) =>
    `${restaurant.displayName} ${restaurant.businessType} ${restaurant.slug}`.toLowerCase().includes(filter.trim().toLowerCase()),
  );

  const reviewChange = async (change: RestaurantPartnerChange, reviewStatus: "APPROVED" | "REJECTED") => {
    const reason = rejectReason.trim();
    if (reviewStatus === "REJECTED" && !reason) {
      setState("Add a reason before rejecting this change.");
      return;
    }
    setState(`Saving ${reviewStatus.toLowerCase()} decision…`);
    try {
      const reviewed = await adminRestaurantApiService.reviewChange(change.id, reviewStatus, reason || undefined);
      setChanges((current) => current.map((item) => item.id === change.id ? { ...item, ...reviewed } : item));
      setRejectingId(null);
      setRejectReason("");
      setState("Decision saved");
    } catch (error) {
      setState(error instanceof Error ? error.message : "Could not save the review decision.");
    }
  };

  const openChangeReview = async (change: RestaurantPartnerChange) => {
    setSelectedChange(change);
    setSelectedDetail(null);
    setDetailLoading(true);
    try {
      setSelectedDetail(await adminRestaurantApiService.detail(change.restaurantId));
    } catch {
      const restaurant = restaurants.find((item) => item.id === change.restaurantId);
      if (restaurant) {
        setSelectedDetail({
          restaurant,
          account: null,
          onboardingApplication: null,
          locations: [],
          menu: { categories: [] },
        });
      }
    } finally {
      setDetailLoading(false);
    }
  };

  if (session.status === "LOADING") {
    return <Panel eyebrow="RESTAURANT MANAGEMENT" title="Loading restaurant partners…" mode="LIVE / AUTHORIZED"><p className={styles.note}>Resolving Platform Admin access.</p></Panel>;
  }
  return (
    <Panel eyebrow="RESTAURANT MANAGEMENT" title="Restaurant partners" mode="LIVE / DATA-SOURCED" className={styles.approvalsPanel}>
      <div className={styles.queueIntro}>
        <div>
          <p>Monitor restaurants and review the changes they make to their profiles, menus, and operating settings.</p>
          <span>Changes are recorded automatically and refreshed every 15 seconds.</span>
        </div>
        <button type="button" onClick={() => void load()}>Refresh</button>
      </div>
      <div className={styles.approvalSummary} aria-label="Restaurant management summary">
        <div className={styles.approvalMetric}><span>Restaurants</span><strong>{restaurants.length}</strong><small>ALL PARTNERS</small></div>
        <div className={styles.approvalMetric}><span>Pending review</span><strong>{changes.filter((change) => change.reviewStatus === "PENDING").length}</strong><small>PARTNER CHANGES</small></div>
        <div className={styles.approvalMetric}><span>Latest change</span><strong>{changes[0] ? new Date(changes[0].createdAt).toLocaleDateString() : "—"}</strong><small>LAST SYNC</small></div>
      </div>
      <div className={styles.filterBar}>
        <label className={styles.searchField}><span>Search restaurants</span><input aria-label="Search restaurants" placeholder="Search name, type, or slug" value={filter} onChange={(event) => setFilter(event.target.value)} /></label>
      </div>
      <div className={styles.tableWrap}>
        <table className={styles.managementTable}>
          <thead><tr><th>Restaurant</th><th>Operational status</th><th>Publication</th><th>Last updated</th><th>Profile</th></tr></thead>
          <tbody>{visibleRestaurants.map((restaurant) => <tr key={restaurant.id}><td><strong>{restaurant.displayName}</strong><small>{restaurant.businessType} · {restaurant.slug}</small></td><td>{restaurant.operationalStatus.replaceAll("_", " ")}</td><td>{restaurant.publicationStatus.replaceAll("_", " ")}</td><td>{new Date(restaurant.updatedAt).toLocaleString()}</td><td><button type="button" onClick={() => void openChangeReview({ id: `profile-${restaurant.id}`, restaurantId: restaurant.id, restaurantName: restaurant.displayName, businessType: restaurant.businessType, eventType: "RESTAURANT PROFILE", entityType: "Restaurant", entityId: restaurant.id, changes: {}, createdAt: restaurant.updatedAt, actorName: restaurant.displayName, actorEmail: "", actorRole: "MERCHANT", reviewStatus: "APPROVED", reviewReason: null, reviewedBy: null, reviewedAt: null })}>View profile & menu</button></td></tr>)}</tbody>
        </table>
      </div>
      <h3 className={styles.sectionTitle}>Recent restaurant changes</h3>
      <div className={styles.tableWrap}>
        <table className={styles.managementTable}>
          <thead><tr><th>Restaurant</th><th>Change</th><th>Details</th><th>Review</th><th>When</th></tr></thead>
          <tbody>{changes.slice(0, 25).map((change) => <tr key={change.id}><td><strong>{change.restaurantName}</strong><small>{change.businessType}</small></td><td>{change.eventType.replaceAll("_", " ")}</td><td>{change.entityType} · {change.changes ? Object.keys(change.changes).join(", ") : "Recorded update"}</td><td><span className={`${styles.statusBadge} ${styles[`status_${change.reviewStatus}`]}`}>{change.reviewStatus}</span>{change.reviewReason ? <small>{change.reviewReason}</small> : null}<div className={styles.actionRow}><button type="button" onClick={() => void openChangeReview(change)}>Review</button>{change.reviewStatus === "PENDING" ? <><button type="button" onClick={() => void reviewChange(change, "APPROVED")}>Approve</button><button type="button" onClick={() => { setRejectingId(change.id); setRejectReason(""); }}>Reject</button></> : null}</div>{rejectingId === change.id ? <div className={styles.reviewReason}><input aria-label="Rejection reason" placeholder="Reason for rejection" value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} /><button type="button" onClick={() => void reviewChange(change, "REJECTED")}>Confirm rejection</button></div> : null}</td><td>{new Date(change.createdAt).toLocaleString()}</td></tr>)}{!changes.length ? <tr><td colSpan={5}>No restaurant changes have been recorded yet.</td></tr> : null}</tbody>
        </table>
      </div>
      {selectedChange ? <div className={styles.reviewOverlay} role="dialog" aria-modal="true" aria-labelledby="restaurant-change-review-title"><div className={styles.reviewDialog}><div className={styles.reviewDialogHeader}><div><p className={styles.eyebrow}>RESTAURANT DETAIL REVIEW</p><h3 id="restaurant-change-review-title">{selectedChange.restaurantName}</h3><span>{selectedChange.eventType.replaceAll("_", " ")}</span></div><button className={styles.reviewClose} type="button" aria-label="Close review" onClick={() => setSelectedChange(null)}>×</button></div>{detailLoading ? <div className={styles.detailLoading}>Loading restaurant profile and menu…</div> : selectedDetail ? <><div className={styles.restaurantPreviewHero}>{selectedDetail.restaurant.coverImageUrl ? <img src={selectedDetail.restaurant.coverImageUrl} alt="" /> : <div className={styles.restaurantPreviewPlaceholder}>Restaurant cover image</div>}<div className={styles.restaurantPreviewIdentity}>{selectedDetail.restaurant.logoUrl ? <img src={selectedDetail.restaurant.logoUrl} alt="" /> : <div className={styles.restaurantLogoPlaceholder}>{selectedDetail.restaurant.displayName.slice(0, 1)}</div>}<div><h4>{selectedDetail.restaurant.displayName}</h4><p>{selectedDetail.restaurant.businessType} · {selectedDetail.restaurant.slug}</p></div></div></div><div className={styles.detailFacts}><div><span>Operational</span><strong>{selectedDetail.restaurant.operationalStatus.replaceAll("_", " ")}</strong></div><div><span>Publication</span><strong>{selectedDetail.restaurant.publicationStatus.replaceAll("_", " ")}</strong></div><div><span>Approval</span><strong>{selectedDetail.restaurant.approvalStatus.replaceAll("_", " ")}</strong></div><div><span>Cuisines</span><strong>{selectedDetail.restaurant.cuisines.join(", ") || "—"}</strong></div><div><span>Delivery</span><strong>{selectedDetail.restaurant.deliveryEta ? `${selectedDetail.restaurant.deliveryEta.min}–${selectedDetail.restaurant.deliveryEta.max} min` : "—"}</strong></div><div><span>Minimum order</span><strong>₹{Math.round(selectedDetail.restaurant.minimumOrderMinor / 100)}</strong></div></div><div className={styles.detailSection}><p className={styles.eyebrow}>RESTAURANT INFORMATION</p><p>{selectedDetail.restaurant.description || "No restaurant description provided."}</p>{selectedDetail.restaurant.publicPhone ? <p>{selectedDetail.restaurant.publicPhone}</p> : null}{selectedDetail.locations.map((location) => <p key={location.id}>{[location.addressLine1, location.addressLine2, location.locality, location.city, location.region, location.postalCode].filter(Boolean).join(", ")}</p>)}</div><div className={styles.detailSection}><div className={styles.detailSectionHeader}><p className={styles.eyebrow}>MENU</p><span>{selectedDetail.menu.categories.reduce((total, category) => total + category.items.length, 0)} items</span></div>{selectedDetail.menu.categories.length ? <div className={styles.menuPreview}>{selectedDetail.menu.categories.map((category) => <section key={category.id}><div className={styles.menuCategoryHeader}><h4>{category.name}</h4><span>{category.publicationStatus}</span></div>{category.description ? <p>{category.description}</p> : null}<div className={styles.menuPreviewGrid}>{category.items.map((item) => <article key={item.id}>{item.imageUrl ? <img src={item.imageUrl} alt="" /> : <div className={styles.menuItemPlaceholder}><UtensilsIcon /></div>}<div><strong>{item.name}</strong><span>₹{Math.round(item.priceMinor / 100)} · {item.dietaryType.replaceAll("_", " ")}</span><small>{item.availability} · {item.publicationStatus}</small>{item.description ? <p>{item.description}</p> : null}</div></article>)}</div></section>)}</div> : <p className={styles.detailEmpty}>No menu items have been added yet.</p>}</div></> : null}<div className={styles.detailSection}><p className={styles.eyebrow}>CHANGES MADE</p><pre className={styles.reviewChangesCode}>{JSON.stringify(selectedChange.changes ?? {}, null, 2)}</pre></div>{selectedChange.reviewReason ? <p className={styles.reviewRejection}><strong>Rejection reason:</strong> {selectedChange.reviewReason}</p> : null}{selectedChange.reviewStatus === "PENDING" ? <div className={styles.reviewDialogActions}><button type="button" onClick={() => { void reviewChange(selectedChange, "APPROVED"); setSelectedChange(null); }}>Approve change</button><button type="button" onClick={() => { setRejectingId(selectedChange.id); setRejectReason(""); }}>Reject change</button></div> : null}{rejectingId === selectedChange.id ? <div className={styles.reviewReason}><input aria-label="Review rejection reason" placeholder="Explain why this change is rejected" value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} /><button type="button" onClick={() => { void reviewChange(selectedChange, "REJECTED"); setSelectedChange(null); }}>Confirm rejection</button></div> : null}</div></div> : null}
      <p className={styles.note}>{state}</p>
    </Panel>
  );
}

function ApprovalView({ initialQueue = "restaurant" }: { initialQueue?: "restaurant" | "delivery" }) {
  const session = useAuthSession();
  const [applications, setApplications] = useState<PartnerRestaurant[]>([]);
  const [deliveryApplications, setDeliveryApplications] = useState<DeliveryApplication[]>([]);
  const [selectedApplicationId, setSelectedApplicationId] = useState<string | null>(null);
  const [selectedApplicationDetail, setSelectedApplicationDetail] = useState<AdminRestaurantDetail | null>(null);
  const [applicationDetailLoading, setApplicationDetailLoading] = useState(false);  const [selectedRestaurantDetail, setSelectedRestaurantDetail] = useState<AdminRestaurantDetail | null>(null);  const [selectedRestaurantDetailLoading, setSelectedRestaurantDetailLoading] = useState(false);
  const [selectedDeliveryApplicationId, setSelectedDeliveryApplicationId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [filter, setFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [queue, setQueue] = useState<"restaurant" | "delivery">(initialQueue);
  const applicationFormRef = useRef<HTMLElement | null>(null);

  const selectedApplication =
    applications.find((item) => item.id === selectedApplicationId) ?? null;

  const openApplication = async (restaurantId: string) => {
    setSelectedApplicationId(restaurantId);
    setSelectedApplicationDetail(null);
    setApplicationDetailLoading(true);
    try {
      setSelectedApplicationDetail(await adminRestaurantApiService.detail(restaurantId));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The onboarding form could not be loaded.");
    } finally {
      setApplicationDetailLoading(false);
    }
  };
  useEffect(() => {
    if (!selectedApplicationId) return;
    const frame = window.requestAnimationFrame(() => {
      applicationFormRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [selectedApplicationId]);
  useEffect(() => {    if (!selectedApplicationId) {      setSelectedRestaurantDetail(null);      return;    }    let active = true;    setSelectedRestaurantDetailLoading(true);    void adminRestaurantApiService.detail(selectedApplicationId)      .then((detail) => {        if (active) setSelectedRestaurantDetail(detail);      })      .catch(() => {        if (active) setSelectedRestaurantDetail(null);      })      .finally(() => {        if (active) setSelectedRestaurantDetailLoading(false);      });    return () => {      active = false;    };  }, [selectedApplicationId]);  const filteredApplications = applications.filter((application) => {
    const search = filter.trim().toLowerCase();
    const matchesSearch =
      !search ||
      `${application.displayName} ${application.businessType} ${application.slug}`
        .toLowerCase()
        .includes(search);
    return matchesSearch && (statusFilter === "all" || application.approvalStatus === statusFilter);
  });
  const filteredDeliveryApplications = deliveryApplications.filter((application) => {
    const search = filter.trim().toLowerCase();
    return (!search || `${application.fullName} ${application.email ?? ""} ${application.vehicleNumber}`.toLowerCase().includes(search)) &&
      (statusFilter === "all" || application.approvalStatus === statusFilter);
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [restaurants, deliveryPartners] = await Promise.all([
        adminRestaurantApiService.list(),
        deliveryOnboardingApiService.listForAdmin(),
      ]);
      setApplications(restaurants);
      setDeliveryApplications(deliveryPartners);
      setMessage("");
    } catch (error) {
      setApplications([]);
      setDeliveryApplications([]);
      setMessage(error instanceof Error ? error.message : "Approval queue could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session.status === "SIGNED_IN") void load();
    if (session.status === "SIGNED_OUT") setLoading(false);
  }, [load, session.status]);

  async function transition(
    restaurantId: string,
    approvalStatus: "UNDER_REVIEW" | "APPROVED" | "REJECTED" | "SUSPENDED",
  ) {
    setMessage(`Saving ${approvalStatus}…`);
    try {
      await adminRestaurantApiService.updateApproval(restaurantId, approvalStatus);
      await load();
      setMessage(`Approval state changed to ${approvalStatus}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Approval transition failed.");
    }
  }

  async function reviewDeliveryPartner(
    application: DeliveryApplication,
    decision: "APPROVED" | "REJECTED" | "SUSPENDED",
  ) {
    const rejectionReason =
      decision === "APPROVED" ? undefined : window.prompt(`Reason for ${decision.toLowerCase()}`)?.trim();
    if (decision !== "APPROVED" && !rejectionReason) return;
    setMessage(`Saving delivery-partner ${decision.toLowerCase()} decision…`);
    try {
      const updated = await deliveryOnboardingApiService.review(application.id, decision, rejectionReason);
      setDeliveryApplications((items) => items.map((item) => item.id === updated.id ? updated : item));
      setMessage(`Delivery partner ${decision.toLowerCase()}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Delivery-partner approval failed.");
    }
  }

  if (session.status === "LOADING" || loading) {
    return (
      <Panel
        eyebrow="REGISTRATION QUEUE"
        title="Loading authoritative applications…"
        mode="LIVE / AUTHORIZED"
      >
        <p className={styles.note}>Resolving Firebase identity and database-backed records.</p>
      </Panel>
    );
  }
  if (session.status === "SIGNED_OUT") {
    return (
      <Panel
        eyebrow="PRIVATE ADMIN ACCESS"
        title="Platform Admin sign-in required"
        mode="LIVE / AUTHORIZED"
      >
        <p className={styles.note}>Approval decisions require an authenticated Admin identity.</p>
        <div className={styles.actionRow}>
          <Link href="/login?role=admin">Sign in as Platform Admin</Link>
        </div>
      </Panel>
    );
  }

  return (
    <Panel
      eyebrow="REGISTRATION QUEUE"
      title="Applications requiring review"
      mode="LIVE / AUTHORIZED"
      className={styles.approvalsPanel}
    >
      <div className={styles.actionRow} aria-label="Application queue switcher">
        <button className={queue === "restaurant" ? styles.restoreButton : undefined} type="button" aria-pressed={queue === "restaurant"} onClick={() => setQueue("restaurant")}>Restaurant partners ({applications.length})</button>
        <button className={queue === "delivery" ? styles.restoreButton : undefined} type="button" aria-pressed={queue === "delivery"} onClick={() => setQueue("delivery")}>Delivery partners ({deliveryApplications.length})</button>
      </div>
      {queue === "restaurant" ? <>
      <div className={styles.queueIntro}>
        <div>
          <p>Review submitted restaurant registrations and make an auditable decision.</p>
          <span>Showing {filteredApplications.length} of {applications.length} applications</span>
        </div>
        <span className={styles.queueLive}><i aria-hidden="true" /> Queue synced</span>
      </div>
      <div className={styles.approvalSummary} aria-label="Approval queue summary">
        {[
          ["Needs review", applications.filter((item) => ["SUBMITTED", "UNDER_REVIEW"].includes(item.approvalStatus)).length, "SUBMITTED / UNDER REVIEW"],
          ["Approved", applications.filter((item) => item.approvalStatus === "APPROVED").length, "ACTIVE ACCESS"],
          ["Suspended", applications.filter((item) => item.approvalStatus === "SUSPENDED").length, "CAN BE RESTORED"],
          ["Rejected", applications.filter((item) => item.approvalStatus === "REJECTED").length, "CLOSED"],
        ].map(([label, value, caption]) => (
          <div className={styles.approvalMetric} key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{caption}</small>
          </div>
        ))}
      </div>
      <div className={styles.filterBar}>
        <label className={styles.searchField}>
          <span>Search queue</span>
          <input
            aria-label="Filter applications"
            placeholder="Search business, type, or slug"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </label>
        <label className={styles.statusField}>
          <span>Status</span>
          <select
            aria-label="Filter status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            <option value="all">All statuses</option>
            <option>APPROVED</option>
            <option>SUSPENDED</option>
            <option>UNDER_REVIEW</option>
            <option>SUBMITTED</option>
            <option>DRAFT</option>
            <option>REJECTED</option>
          </select>
        </label>
      </div>
      {message ? (
        <p className={styles.note} role="status">
          {message}
        </p>
      ) : null}
      <div className={styles.tableWrap}>
        <table className={styles.approvalTable}>
          <thead>
            <tr>
              <th>Applicant / business</th>
              <th>Type</th>
              <th>Created</th>
              <th>Status</th>
              <th>Decision</th>
            </tr>
          </thead>
          <tbody>
            {filteredApplications.map((application) => (
              <tr key={application.id}>
                <td data-label="Business">
                  <div className={styles.businessCell}>
                    <strong>{application.displayName}</strong>
                    <span>{application.slug}</span>
                  </div>
                </td>
                <td data-label="Type">{application.businessType}</td>
                <td data-label="Created">{new Date(application.createdAt).toLocaleDateString()}</td>
                <td data-label="Status">
                  <span className={`${styles.statusBadge} ${styles[`status_${application.approvalStatus}`]}`}>
                    {application.approvalStatus.replaceAll("_", " ")}
                  </span>
                </td>
                <td data-label="Decision">
                  <div className={styles.actionRow}>
                    <button
                      type="button"
                      onClick={() => void openApplication(application.id)}
                    >
                      Review form
                    </button>
                    {application.approvalStatus === "SUBMITTED" ? (
                      <button
                        type="button"
                        onClick={() => {
                          void openApplication(application.id);
                          void transition(application.id, "UNDER_REVIEW");
                        }}
                      >
                        Start review
                      </button>
                    ) : null}
                    {application.approvalStatus === "UNDER_REVIEW" ? (
                      <>
                        <button
                          type="button"
                          onClick={() => void openApplication(application.id)}
                        >
                          Open review
                        </button>
                        <button
                          type="button"
                          onClick={() => void transition(application.id, "APPROVED")}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void transition(application.id, "REJECTED")}
                        >
                          Reject
                        </button>
                      </>
                    ) : null}
                    {application.approvalStatus === "APPROVED" ? (
                      <button
                        type="button"
                        onClick={() => void transition(application.id, "SUSPENDED")}
                      >
                        Suspend
                      </button>
                    ) : null}
                    {application.approvalStatus === "SUSPENDED" ? (
                      <button
                        className={styles.restoreButton}
                        type="button"
                        onClick={() => void transition(application.id, "APPROVED")}
                      >
                        Restore approval
                      </button>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </> : null}
      {queue === "delivery" ? <>
      <section className={styles.panel} aria-labelledby="delivery-partner-review-title">
        <div className={styles.panelHead}>
          <div>
            <p className={styles.eyebrow}>DELIVERY PARTNER APPLICATIONS</p>
            <h3 id="delivery-partner-review-title">Driver review queue</h3>
          </div>
          <span className={styles.mono}>{filteredDeliveryApplications.length} RECORDS</span>
        </div>
        <div className={styles.tableWrap}>
          <table className={styles.approvalTable}>
            <thead><tr><th>Driver / vehicle</th><th>City</th><th>Submitted</th><th>Status</th><th>Decision</th></tr></thead>
            <tbody>{filteredDeliveryApplications.map((application) => (
              <Fragment key={application.id}>
                <tr>
                  <td data-label="Driver"><div className={styles.businessCell}><strong>{application.fullName}</strong><span>{application.vehicleType} · {application.vehicleNumber}</span></div></td>
                  <td data-label="City">{application.city}</td>
                  <td data-label="Submitted">{application.submittedAt ? new Date(application.submittedAt).toLocaleDateString() : "Draft"}</td>
                  <td data-label="Status"><span className={`${styles.statusBadge} ${styles[`status_${application.approvalStatus}`]}`}>{application.approvalStatus}</span></td>
                  <td data-label="Decision"><div className={styles.actionRow}>
                    <button type="button" aria-expanded={selectedDeliveryApplicationId === application.id} onClick={() => setSelectedDeliveryApplicationId((current) => current === application.id ? null : application.id)}>{selectedDeliveryApplicationId === application.id ? "Close details" : "Review"}</button>
                    {application.approvalStatus === "SUBMITTED" || application.approvalStatus === "REJECTED" ? <button type="button" onClick={() => void reviewDeliveryPartner(application, "APPROVED")}>Approve</button> : null}
                    {application.approvalStatus === "APPROVED" ? <button type="button" onClick={() => void reviewDeliveryPartner(application, "SUSPENDED")}>Suspend</button> : null}
                    {application.approvalStatus === "SUBMITTED" ? <button type="button" onClick={() => void reviewDeliveryPartner(application, "REJECTED")}>Reject</button> : null}
                  </div></td>
                </tr>
                {selectedDeliveryApplicationId === application.id ? (
                  <tr className={styles.inlineReviewRow}>
                    <td colSpan={5}>
                      <div className={styles.inlineReview}>
                        <div><span>Application ID</span><strong>{application.id}</strong></div>
                        <div><span>Mealora account</span><strong>{application.accountName ?? application.fullName}</strong></div>
                        <div><span>Login email</span><strong>{application.email ?? "Not provided"}</strong></div>
                        <div><span>Account phone</span><strong>{application.accountPhone ?? application.phone}</strong></div>
                        <div><span>Account status</span><strong>{application.accountStatus ?? "Unknown"}</strong></div>
                        <div><span>Account created</span><strong>{application.accountCreatedAt ? new Date(application.accountCreatedAt).toLocaleString() : "Unknown"}</strong></div>
                        <div><span>Licence number</span><strong>{application.licenceNumber}</strong></div>
                        <div><span>Emergency contact</span><strong>{application.emergencyContact}</strong></div>
                        <div><span>Application contact</span><strong>{application.phone} · {application.city}</strong></div>
                      </div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}</tbody>
          </table>
        </div>
        {!filteredDeliveryApplications.length ? <p className={styles.note}>No delivery-partner applications match this queue.</p> : null}
      </section>
      </> : null}
      {queue === "restaurant" && !filteredApplications.length && !message ? (
        <p className={styles.note}>No applications found.</p>
      ) : null}
      {queue === "restaurant" && selectedApplication ? (
        <section ref={applicationFormRef} className={styles.panel} aria-labelledby="selected-review-title">
          <div className={styles.panelHead}>
            <div>
              <p className={styles.eyebrow}>APPLICATION FORM · READ ONLY</p>
              <h3 id="selected-review-title">{selectedApplication.displayName}</h3>
            </div>
            <div className={styles.applicationReviewStatus}>
              <span className={`${styles.statusBadge} ${styles[`status_${selectedApplication.approvalStatus}`]}`}>
                {selectedApplication.approvalStatus.replaceAll("_", " ")}
              </span>
              <small>Live application</small>
            </div>
          </div>
          <div className={styles.applicationFormSections}>
            {selectedRestaurantDetail?.account ? (
              <section className={styles.applicationFormSection}>
                <div className={styles.applicationFormSectionHead}><span>01</span><div><strong>Login account</strong><small>Firebase account identity; passwords and tokens are never displayed</small></div></div>
                <div className={styles.applicationFormGrid}>
                  <div><span>Account name</span><strong>{selectedRestaurantDetail.account.displayName ?? "Not provided"}</strong></div>
                  <div className={styles.applicationFormWide}><span>Login email</span><strong>{selectedRestaurantDetail.account.email ?? "Not provided"}</strong></div>
                  <div><span>Account phone</span><strong>{selectedRestaurantDetail.account.phone ?? "Not provided"}</strong></div>
                  <div><span>Account status</span><strong>{selectedRestaurantDetail.account.status}</strong></div>
                  <div><span>Account created</span><strong>{new Date(selectedRestaurantDetail.account.createdAt).toLocaleString()}</strong></div>
                </div>
              </section>
            ) : null}            {selectedRestaurantDetailLoading ? <p className={styles.note}>Loading the submitted onboarding details…</p> : null}            {selectedRestaurantDetail?.onboardingApplication ? (              <section className={styles.applicationFormSection}>                <div className={styles.applicationFormSectionHead}><span>01</span><div><strong>Submitted onboarding details</strong><small>Captured from the Restaurant app after authenticated sign-in</small></div></div>                <div className={styles.applicationFormGrid}>                  <div><span>Owner / manager</span><strong>{selectedRestaurantDetail.onboardingApplication.details.ownerName}</strong></div>                  <div><span>Mobile number</span><strong>{selectedRestaurantDetail.onboardingApplication.details.phone}</strong></div>                  <div><span>City</span><strong>{selectedRestaurantDetail.onboardingApplication.details.city}</strong></div>                  <div><span>Cuisine</span><strong>{selectedRestaurantDetail.onboardingApplication.details.cuisine}</strong></div>                  <div className={styles.applicationFormWide}><span>Restaurant address</span><strong>{selectedRestaurantDetail.onboardingApplication.details.address}</strong></div>                  <div><span>FSSAI number</span><strong>{selectedRestaurantDetail.onboardingApplication.details.fssaiNumber}</strong></div>                  <div><span>PAN number</span><strong>{selectedRestaurantDetail.onboardingApplication.details.panNumber}</strong></div>                  <div><span>GSTIN</span><strong>{selectedRestaurantDetail.onboardingApplication.details.gstNumber ?? "Not provided"}</strong></div>                  <div><span>Bank account</span><strong>{selectedRestaurantDetail.onboardingApplication.details.bankAccount ?? "Not provided"}</strong></div>                  <div><span>IFSC</span><strong>{selectedRestaurantDetail.onboardingApplication.details.ifsc ?? "Not provided"}</strong></div>                  <div><span>FSSAI document</span><strong>{selectedRestaurantDetail.onboardingApplication.details.fssaiDocumentName ?? "Not attached"}</strong></div>                  <div><span>PAN document</span><strong>{selectedRestaurantDetail.onboardingApplication.details.panDocumentName ?? "Not attached"}</strong></div>                  <div><span>Restaurant photo</span><strong>{selectedRestaurantDetail.onboardingApplication.details.restaurantPhotoName ?? "Not attached"}</strong></div>                  <div><span>Menu photo</span><strong>{selectedRestaurantDetail.onboardingApplication.details.menuPhotoName ?? "Not attached"}</strong></div>                  <div className={styles.applicationFormWide}><span>Submitted at</span><strong>{new Date(selectedRestaurantDetail.onboardingApplication.submittedAt).toLocaleString()}</strong></div>                </div>              </section>            ) : null}
            <section className={styles.applicationFormSection}>
              <div className={styles.applicationFormSectionHead}><span>01</span><div><strong>Business details</strong><small>Information supplied during registration</small></div></div>
              <div className={styles.applicationFormGrid}>
                <div><span>Business name</span><strong>{selectedApplication.displayName}</strong></div>
                <div><span>Business type</span><strong>{selectedApplication.businessType}</strong></div>
                <div><span>Public slug</span><strong>{selectedApplication.slug}</strong></div>
                <div><span>Cuisine / food type</span><strong>{selectedApplication.cuisines.join(" · ") || "Not provided"}</strong></div>
                <div className={styles.applicationFormWide}><span>Description</span><strong>{selectedApplication.description || "No application description was supplied."}</strong></div>
              </div>
            </section>
            <section className={styles.applicationFormSection}>
              <div className={styles.applicationFormSectionHead}><span>02</span><div><strong>Contact & operations</strong><small>Customer-facing and delivery settings</small></div></div>
              <div className={styles.applicationFormGrid}>
                <div><span>Contact phone</span><strong>{selectedApplication.publicPhone ?? "Not provided"}</strong></div>
                <div><span>Opening hours</span><strong>{selectedApplication.businessHours ? "Mon–Sun · 09:00–22:00" : "Not provided"}</strong></div>
                <div><span>Delivery window</span><strong>{selectedApplication.deliveryEta ? `${selectedApplication.deliveryEta.min}–${selectedApplication.deliveryEta.max} minutes` : "Not provided"}</strong></div>
                <div><span>Delivery radius</span><strong>{selectedApplication.deliveryRadiusKm ? `${selectedApplication.deliveryRadiusKm} km` : "Not provided"}</strong></div>
                <div><span>Minimum order</span><strong>₹{Math.round(selectedApplication.minimumOrderMinor / 100)}</strong></div>
                <div><span>Delivery fee</span><strong>₹{Math.round(selectedApplication.deliveryFeeMinor / 100)}</strong></div>
              </div>
            </section>
            <section className={styles.applicationFormSection}>
              <div className={styles.applicationFormSectionHead}><span>03</span><div><strong>Submission details</strong><small>Review metadata and publication state</small></div></div>
              <div className={styles.applicationFormGrid}>
                <div><span>Application ID</span><strong>{selectedApplication.id}</strong></div>
                <div><span>Submitted / created</span><strong>{new Date(selectedApplication.createdAt).toLocaleString()}</strong></div>
                <div><span>Last updated</span><strong>{new Date(selectedApplication.updatedAt).toLocaleString()}</strong></div>
                <div><span>Publication</span><strong>{selectedApplication.publicationStatus.replaceAll("_", " ")}</strong></div>
              </div>
            </section>
            <section className={styles.applicationFormSection}>
              <div className={styles.applicationFormSectionHead}><span>04</span><div><strong>Restaurant onboarding form</strong><small>Submitted by the restaurant account</small></div></div>
              {applicationDetailLoading ? <p className={styles.note}>Loading the submitted onboarding form…</p> : selectedApplicationDetail?.account && !selectedApplicationDetail.onboardingApplication ? <div className={styles.applicationFormGrid}><div><span>Account name</span><strong>{selectedApplicationDetail.account.displayName || "Not provided"}</strong></div><div><span>Login email</span><strong>{selectedApplicationDetail.account.email || "Not available"}</strong></div><div><span>Account phone</span><strong>{selectedApplicationDetail.account.phone || "Not provided"}</strong></div><div><span>Account status</span><strong>{selectedApplicationDetail.account.status}</strong></div></div> : selectedApplicationDetail?.onboardingApplication ? <div className={styles.applicationFormGrid}>
                <div><span>Account name</span><strong>{selectedApplicationDetail.onboardingApplication.submittedBy?.name || selectedApplicationDetail.onboardingApplication.details.ownerName || "Not provided"}</strong></div>
                <div><span>Login email</span><strong>{selectedApplicationDetail.onboardingApplication.submittedBy?.email || "Not available"}</strong></div>
                <div><span>Owner / manager</span><strong>{selectedApplicationDetail.onboardingApplication.details.ownerName}</strong></div>
                <div><span>Mobile number</span><strong>{selectedApplicationDetail.onboardingApplication.details.phone}</strong></div>
                <div><span>City</span><strong>{selectedApplicationDetail.onboardingApplication.details.city}</strong></div>
                <div><span>Cuisine</span><strong>{selectedApplicationDetail.onboardingApplication.details.cuisine}</strong></div>
                <div><span>FSSAI number</span><strong>{selectedApplicationDetail.onboardingApplication.details.fssaiNumber}</strong></div>
                <div><span>PAN number</span><strong>{selectedApplicationDetail.onboardingApplication.details.panNumber}</strong></div>
                <div><span>GSTIN</span><strong>{selectedApplicationDetail.onboardingApplication.details.gstNumber || "Not provided"}</strong></div>
                <div><span>Bank account</span><strong>{selectedApplicationDetail.onboardingApplication.details.bankAccount || "Not provided"}</strong></div>
                <div><span>IFSC</span><strong>{selectedApplicationDetail.onboardingApplication.details.ifsc || "Not provided"}</strong></div>
                <div className={styles.applicationFormWide}><span>Restaurant address</span><strong>{selectedApplicationDetail.onboardingApplication.details.address}</strong></div>
                <div><span>FSSAI document</span><strong>{selectedApplicationDetail.onboardingApplication.details.fssaiDocumentName || "Not attached"}</strong></div>
                <div><span>PAN document</span><strong>{selectedApplicationDetail.onboardingApplication.details.panDocumentName || "Not attached"}</strong></div>
                <div><span>Submitted at</span><strong>{new Date(selectedApplicationDetail.onboardingApplication.submittedAt).toLocaleString()}</strong></div>
              </div> : <p className={styles.note}>No onboarding form has been submitted for this restaurant yet.</p>}
            </section>
          </div>
          <button type="button" onClick={() => setSelectedApplicationId(null)}>
            Close review
          </button>
        </section>
      ) : null}
    </Panel>
  );
}

function DetailRows({ rows }: { rows: string[][] }) {
  return (
    <div className={styles.detailRows}>
      {rows.map((row) => (
        <p key={row[0]}>
          <span>{row[0]}</span>
          <strong>{row[1]}</strong>
        </p>
      ))}
    </div>
  );
}

type ReadinessReport = {
  status: "ok" | "error";
  dependencies: Record<string, { status: "ok" | "error"; latencyMs?: number; message?: string }>;
};

function AdminOverview() {
  const session = useAuthSession();
  const [applications, setApplications] = useState<PartnerRestaurant[]>([]);
  const [readiness, setReadiness] = useState<ReadinessReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [healthError, setHealthError] = useState("");
  const [operations, setOperations] = useState<AdminOverviewData | null>(null);
  const [operationsError, setOperationsError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    setHealthError("");
    setOperationsError("");
    const healthRequest = fetch(`${apiConfig.baseUrl}/health/ready`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Readiness endpoint returned an error.");
        return (await response.json()) as ReadinessReport;
      })
      .then(setReadiness)
      .catch((reason) => {
        setReadiness(null);
        setHealthError(
          reason instanceof Error ? reason.message : "Platform health is unavailable.",
        );
      });
    const approvalRequest =
      session.status === "SIGNED_IN"
        ? adminRestaurantApiService
            .list()
            .then(setApplications)
            .catch((reason) => {
              setApplications([]);
              setError(
                reason instanceof Error
                  ? reason.message
                  : "Admin overview data could not be loaded.",
              );
            })
        : Promise.resolve();
    const operationsRequest =
      session.status === "SIGNED_IN"
        ? loadAdminOverview()
            .then(setOperations)
            .catch((reason) => {
              setOperations(null);
              setOperationsError(
                reason instanceof Error
                  ? reason.message
                  : "Operational aggregates are unavailable.",
              );
            })
        : Promise.resolve();
    await Promise.allSettled([healthRequest, approvalRequest, operationsRequest]);
    setLoading(false);
  }, [session.status]);

  useEffect(() => {
    if (session.status !== "LOADING") void load();
  }, [load, session.status]);

  const pending = applications.filter((item) =>
    ["SUBMITTED", "UNDER_REVIEW"].includes(item.approvalStatus),
  );
  const attention = [...pending].sort((a, b) => a.createdAt.localeCompare(b.createdAt)).slice(0, 5);
  const healthRows = readiness
    ? Object.entries(readiness.dependencies).map(([name, value]) => ({ name, ...value }))
    : [];
  const approvalDataAvailable = !loading && !error;
  const metricValue = (value: number) => (approvalDataAvailable ? value : "—");
  const operationsValue = (value: number) => (operations ? value : "—");

  function formatMoney(minor: number) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(minor / 100);
  }

  if (session.status === "LOADING") {
    return <p className={styles.overviewState}>Resolving Admin session…</p>;
  }
  if (
    session.status === "SIGNED_OUT" ||
    session.role === "CUSTOMER" ||
    session.role === "MERCHANT" ||
    session.role === "WORKER" ||
    session.role === "DELIVERY_PARTNER"
  ) {
    return (
      <section className={styles.accessPanel}>
        <p className={styles.eyebrow}>PRIVATE PLATFORM CONTROL</p>
        <h2>Sign in as Platform Admin</h2>
        <p>
          Operational metrics and approval records are available only to an authorized Admin
          account.
        </p>
        <Link className={styles.primaryAction} href="/login?role=admin">
          Open Admin sign-in
        </Link>
      </section>
    );
  }

  return (
    <div className={styles.overview}>
      <div className={styles.overviewToolbar}>
        <div>
          <span className={styles.toolbarLabel}>REPORTING CONTEXT</span>
          <strong>
            {new Intl.DateTimeFormat("en-IN", { dateStyle: "full" }).format(new Date())}
          </strong>
        </div>
        <div className={styles.overviewToolbarActions}>
          <button className={styles.refreshButton} type="button" onClick={() => void load()} disabled={loading}>
            {loading ? "Refreshing…" : "Refresh data"}
          </button>
        </div>
      </div>
      {error ? (
        <p className={styles.errorState} role="alert">
          {error}
        </p>
      ) : null}
      <section className={styles.kpiGrid} aria-label="Platform metrics">
        {[
          [
            "Restaurants",
            metricValue(applications.length),
            "All records returned by Admin service",
            "/admin/management/restaurant",
          ],
          [
            "Needs review",
            metricValue(pending.length),
            "Submitted or under review",
            "/admin/approvals",
          ],
          [
            "Orders today",
            operationsValue(operations?.orders.total ?? 0),
            "Created in the current reporting period",
            "/admin",
          ],
          ["Active delivery", operationsValue(operations?.delivery.active ?? 0), "Assigned or on the way", "/admin/delivery"],
          [
            "GMV",
            operations ? formatMoney(operations.financials.grossOrderValueMinor) : "—",
            "Pre-discount order subtotal",
            "/admin/finance",
          ],
          [
            "Recorded fees",
            operations ? formatMoney(operations.financials.recordedPlatformFeeMinor) : "—",
            "Captured or COD order fees",
            "/admin/finance",
          ],
        ].map(([label, value, detail, href]) => (
          <Link className={styles.kpi} href={href as string} key={label as string}>
            <span>{label}</span>
            <strong>{value}</strong>
            <small>{detail}</small>
          </Link>
        ))}
      </section>
      <section className={styles.appConnections} aria-label="Mealora app connections">
        <div className={styles.appConnectionsHeading}>
          <div>
            <p className={styles.eyebrow}>ONE SHARED PLATFORM</p>
            <h2>All three apps, one operations hub</h2>
            <p>Customer orders, restaurant operations, and delivery updates use the shared Mealora API.</p>
          </div>
          <span className={`${styles.connectionState} ${readiness?.status === "ok" ? styles.connectionReady : readiness ? styles.connectionAttention : ""}`}>
            <i />{healthError ? "API unavailable" : readiness?.status === "ok" ? "API services ready" : readiness ? "API needs attention" : "Checking API"}
          </span>
        </div>
        <div className={styles.appConnectionGrid}>
          <Link href="/admin/orders" className={styles.appConnectionCard}>
            <span className={styles.appConnectionIcon}>C</span>
            <span><strong>Mealora customer</strong><small>Orders, customer accounts, and support</small></span>
            <b>Manage →</b>
          </Link>
          <Link href="/admin/management/restaurant" className={styles.appConnectionCard}>
            <span className={styles.appConnectionIcon}>R</span>
            <span><strong>Mealora restaurant</strong><small>Partner approvals and restaurant changes</small></span>
            <b>Manage →</b>
          </Link>
          <Link href="/admin/delivery" className={styles.appConnectionCard}>
            <span className={styles.appConnectionIcon}>D</span>
            <span><strong>Mealora delivery</strong><small>Partner status, assignments, and live coverage</small></span>
            <b>Manage →</b>
          </Link>
        </div>
      </section>
      <div className={styles.overviewColumns}>
        <section className={styles.overviewPanel}>
          <div className={styles.panelTitleRow}>
            <div>
              <p className={styles.eyebrow}>RESTAURANT PIPELINE</p>
              <h2>Applications needing attention</h2>
            </div>
            <Link href="/admin/approvals">Open queue →</Link>
          </div>
          {attention.length ? (
            <div className={styles.approvalList}>
              {attention.map((application) => (
                <Link href="/admin/approvals" className={styles.approvalRow} key={application.id}>
                  <span className={styles.statusPip} />
                  <span>
                    <strong>{application.displayName}</strong>
                    <small>
                      {application.businessType} · submitted{" "}
                      {new Date(application.createdAt).toLocaleDateString("en-IN")}
                    </small>
                  </span>
                  <b>{application.approvalStatus.replace("_", " ")}</b>
                </Link>
              ))}
            </div>
          ) : (
            <p className={styles.emptyState}>
              {error
                ? "Approval records could not be loaded."
                : "No applications are currently awaiting review."}
            </p>
          )}
        </section>
        <section className={styles.overviewPanel}>
          <div className={styles.panelTitleRow}>
            <div>
              <p className={styles.eyebrow}>PLATFORM HEALTH</p>
              <h2>Dependency readiness</h2>
            </div>
            <Link href="/admin/platform-health">Details →</Link>
          </div>
          {healthError ? (
            <p className={styles.errorState}>{healthError}</p>
          ) : healthRows.length ? (
            <div className={styles.healthList}>
              {healthRows.map((item) => (
                <div className={styles.healthRow} key={item.name}>
                  <span>
                    <i className={item.status === "ok" ? styles.healthOk : styles.healthBad} />
                    {item.name}
                  </span>
                  <strong>{item.status === "ok" ? "Healthy" : "Unavailable"}</strong>
                  <small>{item.latencyMs ? `${item.latencyMs} ms` : (item.message ?? "—")}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className={styles.emptyState}>Checking API and infrastructure readiness…</p>
          )}
        </section>
      </div>
      <section className={styles.operationsStrip}>
        <div>
          <p className={styles.eyebrow}>OPERATIONS COVERAGE</p>
          <h2>Keep the core workflows close.</h2>
          {operationsError ? (
            <p className={styles.errorState}>{operationsError}</p>
          ) : operations ? (
            <p>Live order, delivery, and payment aggregates for the current reporting period.</p>
          ) : (
            <p>
              Orders, delivery assignments, payments, and revenue are loading from the Admin
              service.
            </p>
          )}
        </div>
        {operations ? (
          <div className={styles.operationSummary}>
            <div>
              <span>Order states</span>
              {operations.orders.byStatus.map((item) => (
                <strong key={item.status}>
                  {item.status.replaceAll("_", " ")} <b>{item.count}</b>
                </strong>
              ))}
            </div>
            <div>
              <span>Delivery states</span>
              {operations.delivery.byStatus.map((item) => (
                <strong key={item.status}>
                  {item.status.replaceAll("_", " ")} <b>{item.count}</b>
                </strong>
              ))}
            </div>
          </div>
        ) : null}
        <div className={styles.quickActions}>
          <Link href="/admin/approvals">Review applications</Link>
          <Link href="/admin/orders">Open order desk</Link>
          <Link href="/admin/delivery">Track deliveries</Link>
          <Link href="/admin/finance">Review finance</Link>
          <Link href="/admin/audit">View audit controls</Link>
          <Link href="/admin/releases">Manage app releases</Link>
        </div>
      </section>
    </div>
  );
}

function FinanceView() {
  const session = useAuthSession();
  const [data, setData] = useState<AdminFinanceData | null>(null);
  const [filters, setFilters] = useState<AdminFinanceFilters>({ page: 1, pageSize: 20 });
  const [draft, setDraft] = useState<AdminFinanceFilters>({ pageSize: 20 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(
    async (nextFilters: AdminFinanceFilters) => {
      setLoading(true);
      setError("");
      try {
        setData(await loadAdminFinance(nextFilters));
        setFilters(nextFilters);
      } catch (reason) {
        setData(null);
        setError(reason instanceof Error ? reason.message : "Finance records could not be loaded.");
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (session.status === "SIGNED_IN") void load({ page: 1, pageSize: 20 });
    if (session.status === "SIGNED_OUT") setLoading(false);
  }, [load, session.status]);

  function updateDraft(key: keyof AdminFinanceFilters, value: string) {
    setDraft((current) => ({ ...current, [key]: value || undefined }));
  }

  function money(minor: number) {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(minor / 100);
  }

  if (session.status === "LOADING")
    return <p className={styles.overviewState}>Resolving Admin session…</p>;
  if (session.status === "SIGNED_OUT" || session.role !== "ADMIN") {
    return (
      <section className={styles.accessPanel}>
        <p className={styles.eyebrow}>PRIVATE FINANCE WORKSPACE</p>
        <h2>Platform Admin access required</h2>
        <p>
          Payment records and reconciliation details are restricted to authorized Admin accounts.
        </p>
        <Link className={styles.primaryAction} href="/login?role=admin">
          Open Admin sign-in
        </Link>
      </section>
    );
  }

  return (
    <div className={styles.financeWorkspace}>
      <div className={styles.financeHeader}>
        <div><p className={styles.eyebrow}>FINANCE CONTROL CENTRE</p><h2>Money in, money out, clearly accounted for.</h2><p>Review payment activity, recorded fees, COD exposure, and reconciliation signals for one reporting period.</p></div>
        <Link className={styles.financeWorkspaceLink} href="/admin/finance/settlements">Open settlement readiness <span aria-hidden="true">→</span></Link>
      </div>
      <form
        className={styles.financeFilters}
        onSubmit={(event) => {
          event.preventDefault();
          void load({ ...draft, page: 1, pageSize: 20 });
        }}
      >
        <label>
          From
          <input
            type="date"
            value={draft.from ?? ""}
            onChange={(event) =>
              updateDraft("from", event.target.value ? `${event.target.value}T00:00:00.000Z` : "")
            }
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={draft.to?.slice(0, 10) ?? ""}
            onChange={(event) =>
              updateDraft("to", event.target.value ? `${event.target.value}T23:59:59.999Z` : "")
            }
          />
        </label>
        <label>
          Status
          <select
            value={draft.status ?? ""}
            onChange={(event) => updateDraft("status", event.target.value)}
          >
            <option value="">All payment states</option>
            <option value="CAPTURED">Captured</option>
            <option value="PENDING">Pending</option>
            <option value="FAILED">Failed</option>
            <option value="REFUNDED">Refunded</option>
          </select>
        </label>
        <label>
          Method
          <select
            value={draft.paymentMethod ?? ""}
            onChange={(event) => updateDraft("paymentMethod", event.target.value)}
          >
            <option value="">All methods</option>
            <option value="UPI">UPI</option>
            <option value="CARD">Card</option>
            <option value="WALLET">Wallet</option>
            <option value="NET_BANKING">Net banking</option>
          </select>
        </label>
        <label>
          Order reference
          <input
            placeholder="Search order"
            value={draft.orderReference ?? ""}
            onChange={(event) => updateDraft("orderReference", event.target.value)}
          />
        </label>
        <label>
          Restaurant
          <input
            placeholder="Search restaurant"
            value={draft.restaurant ?? ""}
            onChange={(event) => updateDraft("restaurant", event.target.value)}
          />
        </label>
        <button className={styles.primaryAction} type="submit" disabled={loading}>
          {loading ? "Loading…" : "Apply filters"}
        </button>
      </form>
      {error ? (
        <p className={styles.errorState} role="alert">
          {error}
        </p>
      ) : null}
      <p className={styles.financeNote}>
        GMV, recorded platform fees, and COD value are period totals. Payment totals, transaction
        rows, and reconciliation signals follow the filters above. GMV is order value, not platform
        revenue; COD value is not confirmed cash collection.
      </p>
      {data ? (
        <>
          <section className={styles.financeSummary} aria-label="Financial summary">
            {[
              [
                "GMV",
                money(data.summary.grossOrderValueMinor),
                "Non-cancelled order subtotal; not platform revenue",
              ],
              [
                "Recorded platform fees",
                money(data.summary.recordedPlatformFeeMinor),
                "Historical fees recorded on captured or COD orders",
              ],
              [
                "Captured online",
                money(data.summary.capturedMinor),
                "Payment records in CAPTURED state",
              ],
              [
                "Pending online",
                money(data.summary.pendingMinor),
                "Created, pending, or authorized",
              ],
              ["Failed online", money(data.summary.failedMinor), "Payment records in FAILED state"],
              [
                "Recorded refunds",
                money(data.summary.refundedMinor),
                "Payment records in REFUNDED state",
              ],
            ].map(([label, value, detail]) => (
              <article key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{detail}</small>
              </article>
            ))}
          </section>
          <div className={styles.financeColumns}>
            <section className={styles.financePanel}>
              <p className={styles.eyebrow}>RECONCILIATION</p>
              <h2>Signals requiring investigation</h2>
              <div className={styles.reconList}>
                <p>
                  <span>Amount or currency mismatches</span>
                  <b>{data.reconciliation.amountOrCurrencyMismatches}</b>
                </p>
                <p>
                  <span>Captured on closed orders</span>
                  <b>{data.reconciliation.capturedOnClosedOrders}</b>
                </p>
                <p>
                  <span>Refund state mismatches</span>
                  <b>{data.reconciliation.refundStateMismatches}</b>
                </p>
              </div>
              <small className={styles.financeNote}>
                These are read-only signals. No payment or order state is changed here.
              </small>
            </section>
            <section className={styles.financePanel}>
              <p className={styles.eyebrow}>COD VISIBILITY</p>
              <h2>Cash collection is not confirmed</h2>
              <div className={styles.reconList}>
                <p>
                  <span>COD orders</span>
                  <b>{data.cod.orderCount}</b>
                </p>
                <p>
                  <span>COD order value</span>
                  <b>{money(data.cod.orderValueMinor)}</b>
                </p>
                <p>
                  <span>Delivered / cancelled</span>
                  <b>
                    {data.cod.deliveredCount} / {data.cod.cancelledCount}
                  </b>
                </p>
              </div>
              <small className={styles.financeNote}>
                Collection status is unavailable because cash confirmation is not implemented.
              </small>
            </section>
          </div>
          <section className={styles.financeReadout} aria-label="Reporting readout">
            <div><span className={styles.eyebrow}>REPORTING READOUT</span><h2>Follow the money trail.</h2><p>Summary totals are separated from payment records so operators can distinguish order value, payment state, recorded fees, and cash collection.</p></div>
            <div className={styles.financeReadoutLegend}><span><i className={styles.readoutDotGreen} />Captured online</span><span><i className={styles.readoutDotAmber} />Pending online</span><span><i className={styles.readoutDotRed} />Failed online</span></div>
          </section>
          <section className={styles.financePanel}>
            <div className={styles.panelTitleRow}>
              <div>
                <p className={styles.eyebrow}>TRANSACTION RECORDS</p>
                <h2>Payment-to-order correlation</h2>
              </div>
              <span className={styles.financeNote}>
                {data.pagination.total} records · page {data.pagination.page} of{" "}
                {Math.max(data.pagination.pages, 1)}
              </span>
            </div>
            <div className={styles.tableWrap}>
              <table className={styles.financeTable}>
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Restaurant</th>
                    <th>Payment</th>
                    <th>Amount</th>
                    <th>State</th>
                    <th>Order state</th>
                    <th>Created</th>
                    <th>Match</th>
                  </tr>
                </thead>
                <tbody>
                  {data.records.length ? (
                    data.records.map((record) => (
                      <tr key={record.paymentReference}>
                        <td>{record.orderReference}</td>
                        <td>{record.restaurant}</td>
                        <td>
                          {record.paymentMethod}
                          <small>{record.providerReference ?? "No provider reference"}</small>
                        </td>
                        <td>
                          {money(record.amountMinor)} {record.currency}
                        </td>
                        <td>
                          <span className={styles.financeBadge}>{record.paymentStatus}</span>
                        </td>
                        <td>{record.orderStatus}</td>
                        <td>{new Date(record.createdAt).toLocaleString("en-IN")}</td>
                        <td>
                          {record.amountMatchesOrder && record.currencyMatchesOrder ? (
                            <span className={styles.matchGood}>MATCH</span>
                          ) : (
                            <span className={styles.matchBad}>REVIEW</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={8}>
                        <span className={styles.emptyState}>
                          No payment records match the selected filters.
                        </span>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className={styles.pagination}>
              <button
                type="button"
                disabled={loading || data.pagination.page <= 1}
                onClick={() => void load({ ...filters, page: data.pagination.page - 1 })}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={loading || data.pagination.page >= data.pagination.pages}
                onClick={() => void load({ ...filters, page: data.pagination.page + 1 })}
              >
                Next
              </button>
            </div>
          </section>
        </>
      ) : loading ? (
        <p className={styles.overviewState}>Loading authoritative finance records…</p>
      ) : null}
    </div>
  );
}

function SettlementReadinessView() {
  const session = useAuthSession();
  const [data, setData] = useState<AdminSettlementReadiness | null>(null);
  const [filters, setFilters] = useState<AdminFinanceFilters & { restaurantId?: string }>({});
  const [draft, setDraft] = useState(filters);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [batches, setBatches] = useState<Array<Record<string, unknown>>>([]);
  const [actionBusy, setActionBusy] = useState(false);

  const load = useCallback(async (next: typeof filters = {}) => {
    setLoading(true);
    setError("");
    try {
      const result = await loadAdminSettlementReadiness(next);
      setData(result);
      setFilters(next);
      const batchResult = await loadAdminSettlementBatches({ page: 1, pageSize: 30 });
      setBatches(batchResult.batches);
    } catch (reason) {
      setData(null);
      setError(reason instanceof Error ? reason.message : "Settlement readiness is unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session.status === "SIGNED_IN" && session.role === "ADMIN") void load();
    else if (session.status !== "LOADING") setLoading(false);
  }, [session.status, session.role, load]);

  const money = (minor: number) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(minor / 100);
  const updateDraft = (key: string, value: string) =>
    setDraft((current) => ({ ...current, [key]: value || undefined, page: 1 }));
  const summary = data
    ? data.merchants.reduce(
        (totals, merchant) => ({
          captured: totals.captured + merchant.eligibleCapturedMinor,
          fees: totals.fees + merchant.recordedPlatformFeeMinor,
          cod: totals.cod + merchant.codAwaitingCollectionMinor,
          eligible: totals.eligible + (merchant.payable.status === "AVAILABLE" ? 1 : 0),
        }),
        { captured: 0, fees: 0, cod: 0, eligible: 0 },
      )
    : null;

  const actOnBatch = async (batch: Record<string, unknown>, action: "approve" | "paid") => {
    const batchId = String(batch.id ?? "");
    const reason = window.prompt(action === "approve" ? "Approval reason (different Admin than creator):" : "Payout evidence note (different Admin than approver):")?.trim() ?? "";
    if (!reason) return;
    if (reason.length < 5 || reason.length > 240) { setError("Enter a reason between 5 and 240 characters."); return; }
    setActionBusy(true); setError("");
    try {
      if (action === "approve") await approveAdminSettlementBatch(batchId, reason);
      else {
        const reference = window.prompt("External payout reference:")?.trim() ?? "";
        if (!reference) return;
        await markAdminSettlementPaid(batchId, reference, reason);
      }
      await load(filters);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Settlement action failed."); }
    finally { setActionBusy(false); }
  };

  if (session.status === "LOADING")
    return <p className={styles.overviewState}>Resolving Admin session…</p>;
  if (session.status === "SIGNED_OUT" || session.role !== "ADMIN") {
    return (
      <section className={styles.accessPanel}>
        <p className={styles.eyebrow}>PRIVATE SETTLEMENT WORKSPACE</p>
        <h2>Platform Admin access required</h2>
        <p>Merchant settlement-readiness data is restricted to authorized Admin accounts.</p>
        <Link className={styles.primaryAction} href="/login?role=admin">
          Open Admin sign-in
        </Link>
      </section>
    );
  }

  return (
    <div className={styles.financeWorkspace}>
      <div className={styles.settlementNotice}>
        <strong>Audited settlement controls</strong>
        <span>Only captured online payments and COD orders with recorded collection evidence are eligible. Delivery-partner payouts remain disabled.</span>
      </div>
      <form
        className={styles.financeFilters}
        onSubmit={(event) => {
          event.preventDefault();
          void load({ ...draft, page: 1, pageSize: 20 });
        }}
      >
        <label>
          From
          <input
            type="date"
            value={draft.from?.slice(0, 10) ?? ""}
            onChange={(event) =>
              updateDraft("from", event.target.value ? `${event.target.value}T00:00:00.000Z` : "")
            }
          />
        </label>
        <label>
          To
          <input
            type="date"
            value={draft.to?.slice(0, 10) ?? ""}
            onChange={(event) =>
              updateDraft("to", event.target.value ? `${event.target.value}T23:59:59.999Z` : "")
            }
          />
        </label>
        <label>
          Restaurant ID
          <input
            placeholder="Optional UUID"
            value={draft.restaurantId ?? ""}
            onChange={(event) => updateDraft("restaurantId", event.target.value)}
          />
        </label>
        <button className={styles.primaryAction} type="submit" disabled={loading}>
          {loading ? "Loading…" : "Analyze readiness"}
        </button>
      </form>
      {error ? (
        <p className={styles.errorState} role="alert">
          {error}
        </p>
      ) : null}
      {data ? (
        <>
          <section className={styles.financeSummary} aria-label="Settlement summary">
            <article><span>Captured online</span><strong>{money(summary?.captured ?? 0)}</strong><small>Payment evidence recorded</small></article>
            <article><span>Recorded platform fees</span><strong>{money(summary?.fees ?? 0)}</strong><small>Fees linked to eligible orders</small></article>
            <article><span>COD awaiting evidence</span><strong>{money(summary?.cod ?? 0)}</strong><small>Collection proof still required</small></article>
            <article><span>Eligible merchants</span><strong>{summary?.eligible ?? 0}</strong><small>Ready for a draft batch</small></article>
          </section>
          <div className={styles.panelTitleRow}>
            <div>
              <p className={styles.eyebrow}>MERCHANT BREAKDOWN</p>
              <h2>Source amounts and exclusions</h2>
            </div>
            <span className={styles.financeNote}>
              {data.pagination.total} merchants · page {data.pagination.page} of{" "}
              {Math.max(data.pagination.pages, 1)}
            </span>
          </div>
          <div className={styles.settlementTableWrap}>
            <table className={styles.financeTable}>
              <thead>
                <tr>
                  <th>Restaurant</th>
                  <th>Captured online</th>
                  <th>Recorded fees</th>
                  <th>Refunds</th>
                  <th>COD awaiting evidence</th>
                  <th>Readiness</th>
                </tr>
              </thead>
              <tbody>
                {data.merchants.length ? (
                  data.merchants.map((merchant) => (
                    <tr key={merchant.restaurantId}>
                      <td>
                        <strong>{merchant.restaurant}</strong>
                        <small>
                          {merchant.orderCount} orders · {merchant.deliveredCodCount} delivered COD
                        </small>
                      </td>
                      <td>{money(merchant.eligibleCapturedMinor)}</td>
                      <td>{money(merchant.recordedPlatformFeeMinor)}</td>
                      <td>{money(merchant.recordedRefundMinor)}</td>
                      <td>{money(merchant.codAwaitingCollectionMinor)}</td>
                      <td>
                        <span className={merchant.payable.status === "AVAILABLE" ? styles.matchGood : styles.matchBad}>{merchant.payable.status === "AVAILABLE" ? `ELIGIBLE ${money(merchant.payable.amountMinor ?? 0)}` : "NOT ELIGIBLE"}</span>
                        <small>{merchant.exclusions.join(" · ")}</small>
                        {merchant.payable.status === "AVAILABLE" && draft.from && draft.to ? (
                          <button className={styles.primaryAction} type="button" onClick={() => void createAdminSettlementBatch({ restaurantId: merchant.restaurantId, from: draft.from!, to: draft.to! }).then(() => load(filters)).catch((reason) => setError(reason instanceof Error ? reason.message : "Could not create settlement batch."))}>Create draft batch</button>
                        ) : null}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6}>
                      <span className={styles.emptyState}>
                        No merchant records match this period.
                      </span>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <section className={styles.settlementBatches}>
            <div className={styles.panelTitleRow}><div><p className={styles.eyebrow}>DUAL CONTROL</p><h2>Settlement batches</h2></div><span className={styles.financeNote}>Creator, approver, and payout recorder must be separate Admin actions.</span></div>
            {batches.length ? <div className={styles.settlementTableWrap}><table className={styles.financeTable}><thead><tr><th>Restaurant / batch</th><th>Period</th><th>Net payable</th><th>Status</th><th>Controls</th></tr></thead><tbody>{batches.map((batch) => <tr key={String(batch.id)}><td><strong>{String(batch.restaurant ?? "Restaurant")}</strong><small>{String(batch.id)}</small></td><td>{new Date(String(batch.periodFrom)).toLocaleDateString()} – {new Date(String(batch.periodTo)).toLocaleDateString()}</td><td>{money(Number(batch.netPayableMinor ?? 0))}</td><td>{String(batch.status)}</td><td>{batch.status === "DRAFT" ? <button className={styles.primaryAction} type="button" disabled={actionBusy} onClick={() => void actOnBatch(batch, "approve")}>Second-person approve</button> : batch.status === "APPROVED" ? <button className={styles.primaryAction} type="button" disabled={actionBusy} onClick={() => void actOnBatch(batch, "paid")}>Record payout evidence</button> : batch.externalPayoutReference ? <small>Reference: {String(batch.externalPayoutReference)}</small> : "—"}</td></tr>)}</tbody></table></div> : <p className={styles.emptyState}>No settlement batches yet. Create a draft from an eligible merchant above.</p>}
            <p className={styles.financeNote}>“Record payout evidence” stores an external reference; it does not transfer money. A payout provider is not configured.</p>
          </section>
          <div className={styles.pagination}>
            <button
              type="button"
              disabled={loading || data.pagination.page <= 1}
              onClick={() => void load({ ...filters, page: data.pagination.page - 1 })}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={loading || data.pagination.page >= data.pagination.pages}
              onClick={() => void load({ ...filters, page: data.pagination.page + 1 })}
            >
              Next
            </button>
          </div>
        </>
      ) : loading ? (
        <p className={styles.overviewState}>Loading settlement-readiness records…</p>
      ) : null}
    </div>
  );
}

function AdminSupportReportsView() {
  const [reports, setReports] = useState<SupportReport[]>([]);
  const refresh = useCallback(() => setReports(listSupportReports()), []);
  useEffect(() => {
    refresh();
    window.addEventListener(SUPPORT_REPORT_UPDATED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => { window.removeEventListener(SUPPORT_REPORT_UPDATED_EVENT, refresh); window.removeEventListener("storage", refresh); };
  }, [refresh]);
  const setStatus = (report: SupportReport, status: SupportReportStatus) => updateSupportReport(report.id, status);
  return <Panel eyebrow="CUSTOMER SUPPORT" title="Report history" mode="LIVE / SHARED" className={styles.reviewModerationPanel}>
    <div className={styles.reviewModerationSummary}><article><span>Total reports</span><strong>{reports.length}</strong></article><article><span>In review</span><strong>{reports.filter((report) => report.status === "IN_REVIEW").length}</strong></article><article><span>Resolved</span><strong>{reports.filter((report) => report.status === "RESOLVED").length}</strong></article></div>
    <div className={styles.reviewModerationList}>{reports.map((report) => <article className={styles.reviewModerationCard} key={report.id}><div className={styles.reviewModerationCardHead}><div><strong>{report.category === "ORDER_ISSUE" ? "Order issue" : "Support request"}</strong><span>{report.orderNumber} · raised {new Date(report.createdAt).toLocaleString("en-IN")}</span></div><span className={styles.reviewStatusBadge}>{report.status.replaceAll("_", " ")}</span></div><p className={styles.reviewComment}>{report.message}</p><div className={styles.reviewModerationActions}><select aria-label={`Update status for ${report.orderNumber}`} value={report.status} onChange={(event) => setStatus(report, event.target.value as SupportReportStatus)}><option value="IN_REVIEW">In review</option><option value="RESOLVED">Resolved</option></select></div></article>)}</div>
  </Panel>;
}

function AdminReviewsView() {
  const { status } = useAuthSession();
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [filter, setFilter] = useState<"ALL" | ReviewModerationStatus>("ALL");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const next = await adminReviewApiService.list();
      setReviews(next);
      setMessage("");
    } catch (error) {
      setReviews([]);
      setMessage(error instanceof Error ? error.message : "Reviews could not be loaded.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { if (status !== "SIGNED_OUT") void load(); else { setReviews([]); setLoading(false); } }, [load, status]);
  const visible = reviews.filter((review) => {
    const haystack = `${review.restaurantName} ${review.deliveryPartnerName ?? ""} ${review.customerName} ${review.orderNumber} ${review.comment}`.toLowerCase();
    return (filter === "ALL" || review.moderationStatus === filter) && haystack.includes(query.toLowerCase());
  });
  const moderate = async (review: AdminReview, next: ReviewModerationStatus) => {
    const reason = next === "HIDDEN" ? window.prompt("Why should this review be hidden?")?.trim() : undefined;
    if (next === "HIDDEN" && !reason) return;
    try {
      await adminReviewApiService.moderate(review.id, next, reason);
      setReviews((items) => items.map((item) => item.id === review.id ? { ...item, moderationStatus: next, moderationReason: reason ?? null } : item));
      setMessage(next === "HIDDEN" ? "Review hidden from customers and partners." : "Review restored.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to update review."); }
  };
  const remove = async (review: AdminReview) => {
    if (!window.confirm("Delete this review permanently? This cannot be undone.")) return;
    try {
      await adminReviewApiService.remove(review.id);
      setReviews((items) => items.filter((item) => item.id !== review.id));
      setMessage("Review deleted.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to delete review."); }
  };
  const stars = (value?: number) => value ? "★".repeat(value) + "☆".repeat(5 - value) : "—";
  return <div className={styles.reviewModerationPanel}>
    <div className={styles.reviewModerationIntro}><div><p className={styles.eyebrow}>CUSTOMER FEEDBACK</p><h2>Review moderation</h2><p>Keep restaurant and delivery-partner feedback visible, respectful, and useful.</p></div><button type="button" className={styles.refreshButton} onClick={() => void load()}>Refresh</button></div>
    <div className={styles.reviewModerationSummary}><article><span>Total reviews</span><strong>{reviews.length}</strong></article><article><span>Visible</span><strong>{reviews.filter((r) => r.moderationStatus === "VISIBLE").length}</strong></article><article><span>Hidden</span><strong>{reviews.filter((r) => r.moderationStatus === "HIDDEN").length}</strong></article></div>
    <div className={styles.reviewModerationToolbar}><input aria-label="Search reviews" placeholder="Search hotel, restaurant, customer, or order…" value={query} onChange={(event) => setQuery(event.target.value)} /><select aria-label="Review visibility" value={filter} onChange={(event) => setFilter(event.target.value as "ALL" | ReviewModerationStatus)}><option value="ALL">All reviews</option><option value="VISIBLE">Visible only</option><option value="HIDDEN">Hidden only</option></select></div>
    {message && <p className={styles.note}>{message}</p>}
    {loading ? <p className={styles.overviewState}>Loading reviews…</p> : visible.length === 0 ? <p className={styles.overviewState}>No reviews match this view.</p> : <div className={styles.reviewModerationList}>{visible.map((review) => <article className={styles.reviewModerationCard} key={review.id}><div className={styles.reviewModerationCardHead}><div><strong>{review.restaurantName}</strong><span>{review.orderNumber} · {review.customerName}</span></div><span className={`${styles.reviewStatusBadge} ${review.moderationStatus === "HIDDEN" ? styles.reviewStatusHidden : ""}`}>{review.moderationStatus}</span></div><p className={styles.reviewRatingLine}><span>Restaurant <b>{stars(review.restaurantRating)}</b></span><span>Delivery {review.deliveryPartnerName ? `· ${review.deliveryPartnerName}` : ""} <b>{stars(review.deliveryRating)}</b></span></p><p className={styles.reviewComment}>{review.comment || "No written comment."}</p>{review.partnerReply && <p className={styles.reviewReply}><strong>Partner reply:</strong> {review.partnerReply}</p>}{review.moderationReason && <p className={styles.reviewModerationReason}>Reason: {review.moderationReason}</p>}<div className={styles.reviewModerationActions}>{review.moderationStatus === "VISIBLE" ? <button type="button" onClick={() => void moderate(review, "HIDDEN")}>Hide review</button> : <button type="button" onClick={() => void moderate(review, "VISIBLE")}>Restore review</button>}<button type="button" className={styles.dangerAction} onClick={() => void remove(review)}>Delete permanently</button></div></article>)}</div>}
  </div>;
}

const mealoraApps = [
  {
    label: "Customer app",
    name: "Mealora Mobile",
    slug: "mealora-mobile",
    projectId: "dd6d03b2-9d35-4833-82e0-597f55587062",
    identifier: "com.mealora.mobile",
    source: "C:\\x",
  },
  {
    label: "Restaurant app",
    name: "Mealora Restaurant",
    slug: "mealora-restaurant",
    projectId: "069c9f62-28f0-49e9-9e28-03e33e7757b1",
    identifier: "com.mealora.restaurant",
    source: "C:\\mealora-restaurant",
  },
  {
    label: "Delivery app",
    name: "Mealora Delivery",
    slug: "mealora-delivery",
    projectId: "62a3460d-681b-45eb-b762-760b03296790",
    identifier: "com.mealora.delivery",
    source: "C:\\mealora-delivery",
  },
] as const;

function ReleaseCenterView() {
  return (
    <>
      <section className={styles.releaseNotice} role="status">
        <span className={styles.releaseNoticeMark}>!</span>
        <div>
          <strong>OTA is configured in source; installed builds need a fresh native build before receiving updates.</strong>
          <p>
            The three apps now declare Expo Updates URLs, app-version runtimes, staging/preview/production channels,
            and safe in-app update prompts. Existing APKs cannot receive updates until rebuilt with this native configuration.
            This page remains read-only until a protected, audited release pipeline is connected.
          </p>
        </div>
      </section>
      <div className={styles.releaseGrid}>
        {mealoraApps.map((app) => {
          const projectUrl = `https://expo.dev/accounts/krishnaissober/projects/${app.slug}`;
          return (
            <article className={styles.releaseAppCard} key={app.slug}>
              <div className={styles.releaseAppHeading}>
                <div>
                  <span>{app.label}</span>
                  <h2>{app.name}</h2>
                </div>
                <span className={styles.releaseBadge}>BUILD REQUIRED</span>
              </div>
              <dl>
                <div><dt>Application ID</dt><dd>{app.identifier}</dd></div>
                <div><dt>Expo project</dt><dd>{app.slug}</dd></div>
                <div><dt>Project ID</dt><dd>{app.projectId}</dd></div>
                <div><dt>Local source</dt><dd>{app.source}</dd></div>
                <div><dt>Update channels</dt><dd>staging · preview · production</dd></div>
                <div><dt>Runtime compatibility</dt><dd>App version policy</dd></div>
                <div><dt>Update prompt</dt><dd>Configured · safe restart checks</dd></div>
              </dl>
              <div className={styles.releaseActions}>
                <a href={projectUrl} target="_blank" rel="noreferrer">Open Expo project</a>
                <a href={`${projectUrl}/builds`} target="_blank" rel="noreferrer">Build history</a>
                <a href={`${projectUrl}/updates`} target="_blank" rel="noreferrer">Update history</a>
              </div>
            </article>
          );
        })}
      </div>
      <Panel eyebrow="SAFE RELEASE FLOW" title="How app updates should work" mode="RELEASE POLICY">
        <div className={styles.releaseFlow}>
          <article><b>01</b><strong>Separate code from native changes</strong><p>JavaScript and bundled assets can use OTA updates. Native modules, permissions, and app configuration require a new signed binary and store or internal distribution.</p></article>
          <article><b>02</b><strong>Verify on staging first</strong><p>Use a staging channel and the same runtime/environment as production, then check login, ordering, restaurant changes, delivery tracking, and payments.</p></article>
          <article><b>03</b><strong>Roll out gradually</strong><p>Start with a small canary group, watch crash and update adoption signals, and expand only after the release remains healthy.</p></article>
          <article><b>04</b><strong>Keep rollback ready</strong><p>Every release needs a known-good rollback and an audit record. Never reload during checkout or an active delivery.</p></article>
        </div>
        <p className={styles.releaseFootnote}>
          The update check is part of each app, and applying an update is deferred during active orders/deliveries.
          Store-required binary releases still need a separate version notice and store link. Secrets for Expo or CI must stay server-side.
        </p>
      </Panel>
      <Panel eyebrow="RESEARCH LINKS" title="Release controls and compatibility" mode="EXPO UPDATE">
        <div className={styles.releaseReferenceLinks}>
          <a href="https://docs.expo.dev/eas-update/deployment/" target="_blank" rel="noreferrer">Channels, runtimes, and deployments</a>
          <a href="https://docs.expo.dev/eas-update/rollouts/" target="_blank" rel="noreferrer">Staged rollout and revert workflow</a>
          <a href="https://docs.expo.dev/eas-update/runtime-versions/" target="_blank" rel="noreferrer">Prevent incompatible native updates</a>
          <a href="https://docs.expo.dev/eas-update/download-updates/" target="_blank" rel="noreferrer">Download and prompt for updates</a>
        </div>
      </Panel>
    </>
  );
}

function CapabilityReadinessView({ title, detail, prerequisites }: { title: string; detail: string; prerequisites: string[] }) {
  return (
    <Panel eyebrow="CONTROL AVAILABILITY" title={title} mode="NOT CONNECTED">
      <p className={styles.capabilityDetail}>{detail}</p>
      <h3 className={styles.capabilitySubhead}>Required before enabling this control</h3>
      <ul className={styles.capabilityList}>{prerequisites.map((item) => <li key={item}>{item}</li>)}</ul>
      <p className={styles.capabilityFootnote}>This page intentionally shows setup status instead of sample records. No operation is sent to the apps from here.</p>
    </Panel>
  );
}

function AdminInfrastructureHealthView() {
  const [report, setReport] = useState<ReadinessReport | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`${apiConfig.baseUrl}/health/ready`, { cache: "no-store" });
      if (!response.ok) throw new Error(`Readiness check returned ${response.status}.`);
      setReport(await response.json() as ReadinessReport);
    } catch (reason) {
      setReport(null);
      setError(reason instanceof Error ? reason.message : "Infrastructure readiness is unavailable.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return <Panel eyebrow="LIVE INFRASTRUCTURE CHECK" title="Database and cache readiness" mode={report?.status === "ok" ? "LIVE / READY" : "LIVE / ATTENTION"}>
    <div className={styles.healthToolbar}><p>Live probe from the shared Mealora API. This check covers PostgreSQL and Redis only; it does not imply that payment, maps, identity, or push providers are healthy.</p><button type="button" className={styles.refreshButton} onClick={() => void load()} disabled={loading}>{loading ? "Checking…" : "Check again"}</button></div>
    {error ? <p className={styles.errorState} role="alert">{error}</p> : null}
    {report ? <div className={styles.healthDependencyGrid}>{Object.entries(report.dependencies).map(([name, dependency]) => <article key={name}><span className={dependency.status === "ok" ? styles.healthStatusOk : styles.healthStatusError}>{dependency.status === "ok" ? "READY" : "UNAVAILABLE"}</span><strong>{name === "postgres" ? "PostgreSQL" : name === "redis" ? "Redis" : name}</strong><small>{dependency.latencyMs === undefined ? "Latency not reported" : `${dependency.latencyMs} ms`} {dependency.message ? `· ${dependency.message}` : ""}</small></article>)}</div> : !error ? <p className={styles.overviewState}>{loading ? "Checking API dependencies…" : "No readiness report received."}</p> : null}
  </Panel>;
}

export function AdminPortalPage({ section }: { section: AdminSection }) {
  if (section === "dashboard")
    return (
      <OperationsShell
        portal="admin"
        eyebrow="PLATFORM OWNER / OVERVIEW"
        title="Platform overview"
        description="Monitor marketplace approvals, operational coverage, and infrastructure readiness from one control centre."
        modeLabel="LIVE / DATA-SOURCED"
      >
        <AdminOverview />
      </OperationsShell>
    );
  const config = records[section];
  let content: ReactNode;
  if (section === "approvals") content = <ApprovalView />;
  else if (section === "restaurant-management") content = <RestaurantManagementView />;
  else if (section === "customer-management") content = <AdminCustomerAccounts />;
  else if (section === "customer-app") content = <AdminCustomerAccounts />;
  else if (section === "restaurant-app") content = <RestaurantManagementView />;
  else if (section === "delivery-app") content = <><ApprovalView initialQueue="delivery" /><div style={{ height: 20 }} /><AdminDeliveryMonitoring /></>;
  else if (section === "reviews") content = <AdminReviewsView />;
  else if (section === "reports") content = <AdminSupportReportsView />;
  else if (section === "releases") content = <ReleaseCenterView />;
  else if (section === "delivery-management") content = <ApprovalView initialQueue="delivery" />;
  else if (section === "finance") content = <FinanceView />;
  else if (section === "settlements") content = <SettlementReadinessView />;
  else if (section === "delivery") content = <AdminDeliveryMonitoring />;
  else if (section === "orders") content = <AdminOrderDesk />;
  else if (section === "configuration") content = <PlatformConfigurationView />;
  else if (section === "categories") content = <PlatformCategoriesView />;
  else if (section === "service-zones") content = <ServiceZonesView />;
  else if (section === "fees") content = <PlatformFeesView />;
  else if (section === "taxes") content = <PlatformFeesView tax />;
  else if (section === "offers") content = <PlatformOffersView />;
  else if (section === "feature-flags") content = <CapabilityReadinessView title="Feature flags are not connected" detail="There is no persisted flag service or client-side flag evaluation contract shared across the customer, restaurant, and delivery apps." prerequisites={["Add a typed, server-owned flag registry with environment and app targeting.", "Require admin authorization, audit records, and staged activation for each change.", "Add safe defaults and kill-switch behavior to all three apps before exposing live controls."]} />;
  else if (section === "notifications") content = <CapabilityReadinessView title="Notification operations are not connected" detail="The admin API does not currently provide a durable notification-template/outbox console or delivery receipts across app roles." prerequisites={["Add a durable outbox and retry/dead-letter handling.", "Add push token lifecycle, provider receipts, and delivery metrics.", "Version templates, preview each role, and audit sends without exposing personal data."]} />;
  else if (section === "integrations") content = <CapabilityReadinessView title="Third-party integration health is not instrumented" detail="The API readiness check currently reports PostgreSQL and Redis only. Other providers must not be shown as healthy without real probes." prerequisites={["Add safe, timeout-bounded health checks for identity, maps, payments, and messaging.", "Never return credentials or provider response payloads to the browser.", "Record last checked time, latency, and actionable error category for each integration."]} />;
  else if (section === "platform-health") content = <AdminInfrastructureHealthView />;
  else if (section === "audit") content = <AdminAuditLog />;
  else if (section === "security") content = <CapabilityReadinessView title="Admin security controls need server-side policy" detail="Admin API routes check the active ADMIN role. Admin MFA policy, role assignment, session revocation, and security-event review are not managed from this site." prerequisites={["Enforce MFA/step-up for privileged operations at the identity/API boundary.", "Add scoped admin roles and two-person approval for high-impact actions.", "Add session revocation and immutable security-event reporting."]} />;
  else if (section === "content") content = <PlatformConfigurationView />;
  else
    content = (
      <Panel eyebrow="PLATFORM CONTENT" title="Announcements and banners">
        <SimpleTable
          headers={["Content", "Surface", "Validity", "Status"]}
          rows={[
            ["Weekend delivery notice", "Homepage banner", "This weekend", "PUBLISHED"],
            ["New service zone", "Announcement", "Scheduled", "DRAFT"],
            ["Safety information", "Policy block", "Ongoing", "PUBLISHED"],
          ]}
        />
      </Panel>
    );
  return (
    <OperationsShell
      portal="admin"
      eyebrow={config.eyebrow}
      title={config.title}
      description={config.description}
      modeLabel={section === "approvals" ? "LIVE / AUTHORIZED" : undefined}
    >
      {content}
    </OperationsShell>
  );
}

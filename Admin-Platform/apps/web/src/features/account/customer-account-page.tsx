"use client";

import Image from "next/image";
import Link from "next/link";
import { type ChangeEvent, type FormEvent, type ReactNode, useEffect, useState } from "react";
import { AuthError, AuthSuccess } from "@/features/auth/components/auth-components";
import { Footer } from "@/features/discovery/components/footer";
import { OrderStatusBadge } from "@/features/orders/components/order-status";
import { formatCartMoney } from "@/services/cart-service";
import {
  type CustomerProfile,
  customerAccountService,
  type SavedAddress,
  type SavedAddressInput,
} from "@/services/customer-account-service";
import {
  isTerminalOrderStatus,
  orderDetailHref,
  orderTrackingHref,
} from "@/services/order-service";
import { useAuthSession } from "@/state/auth-session";
import { useCustomerLocation } from "@/state/customer-location";
import { ArrowRightIcon, LocationIcon } from "@/components/ui/icons";
import { useOrders } from "@/state/order-state";
import { SUPPORT_REPORT_UPDATED_EVENT, listSupportReports, type SupportReport } from "@/services/support-report-service";
import type { CustomerOrder } from "@/types/order";

export type AccountSection = "overview" | "profile" | "addresses" | "orders" | "security";

const navItems: Array<{ id: AccountSection; label: string; href: string }> = [
  { id: "overview", label: "Account overview", href: "/account" },
  { id: "profile", label: "Profile", href: "/account/profile" },
  { id: "addresses", label: "Saved addresses", href: "/account/addresses" },
  { id: "orders", label: "Orders", href: "/account/orders" },
  { id: "security", label: "Security", href: "/account/security" },
];

export function CustomerAccountPage({ section }: { section: AccountSection }) {
  const { status, user, signOut } = useAuthSession();
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (status !== "SIGNED_IN") {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    void Promise.all([
      customerAccountService.getProfile(),
      section === "addresses" ? customerAccountService.listAddresses() : Promise.resolve([]),
    ])
      .then(([nextProfile, nextAddresses]) => {
        if (!active) return;
        setProfile(nextProfile);
        setAddresses(nextAddresses as SavedAddress[]);
      })
      .catch((reason: unknown) => {
        if (active)
          setError(reason instanceof Error ? reason.message : "Account data is unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [section, status]);

  if (status === "LOADING" || loading)
    return <AccountShell section={section}>Loading your account…</AccountShell>;
  if (status !== "SIGNED_IN" || !user) {
    return (
      <AccountShell section={section}>
        <AuthSuccess title="Sign in to your account">
          Your profile, addresses and security details are available after authentication.
        </AuthSuccess>
      </AccountShell>
    );
  }
  // The API contract uses uppercase roles, but normalizing here keeps the
  // customer workspace resilient to legacy/lowercase identity records without
  // weakening the role gate.
  const assignedRole = profile?.role?.trim().toUpperCase();
  if (profile && assignedRole && assignedRole !== "CUSTOMER") {
    const roleDestination =
      assignedRole === "MERCHANT"
        ? "/partner"
        : assignedRole === "DELIVERY_PARTNER"
          ? "/delivery"
          : assignedRole === "ADMIN"
            ? "/admin"
            : "/worker";
    return (
      <AccountShell section={section} onSignOut={() => void signOut()}>
        <section className="account-card account-identity-card account-identity-card--restricted">
          <Avatar name={profile.displayName ?? profile.email ?? "Mealora user"} />
          <div className="account-identity-card__copy">
            <p className="eyebrow">Your Mealora profile</p>
            <h3>{profile.displayName || "Mealora user"}</h3>
            <p>{profile.email || profile.phone || "Contact details unavailable"}</p>
            <small>Signed in as {assignedRole.replaceAll("_", " ").toLocaleLowerCase()}</small>
          </div>
          <span className="status-badge">{profile.status}</span>
        </section>
        <AuthError>This customer account area is not available to your assigned role.</AuthError>
        <Link className="button button--primary" href={roleDestination}>
          Open your workspace
        </Link>
      </AccountShell>
    );
  }

  const identity = profile ?? {
    id: "",
    firebaseUid: user.uid,
    role: "CUSTOMER",
    status: "ACTIVE",
    email: user.email,
    phone: user.phoneNumber,
    displayName: user.displayName,
    createdAt: "",
    updatedAt: "",
  };

  return (
    <AccountShell section={section} onSignOut={() => void signOut()}>
      {error ? <AuthError>{error}</AuthError> : null}
      {section === "overview" ? <Overview profile={identity} /> : null}
      {section === "profile" ? <ProfileEditor profile={identity} onSaved={setProfile} /> : null}
      {section === "addresses" ? (
        <AddressesEditor addresses={addresses} onChange={setAddresses} />
      ) : null}
      {section === "security" ? <Security profile={identity} /> : null}
    </AccountShell>
  );
}

function AccountShell({
  children,
  onSignOut,
  section,
}: {
  children: ReactNode;
  onSignOut?: () => void;
  section: AccountSection;
}) {
  return (
    <div className="account-page">
      <header className="account-header">
        <Link className="brand" href="/" aria-label="Mealora home">
          <Image className="mealora-logo mealora-logo--compact" src="/mealora-logo.png" alt="Mealora" width={128} height={40} />
          <span className="brand__name">Mealora</span>
        </Link>
        <Link className="account-header__back" href="/">
          Back to marketplace
        </Link>
      </header>
      <main className="account-layout">
        <aside className="account-nav" aria-label="Account sections">
          <p className="eyebrow">Customer account</p>
          <h1>Account</h1>
          <nav>
            {navItems.map((item) => (
              <Link
                className={item.id === section ? "is-active" : undefined}
                href={item.href}
                key={item.id}
              >
                {item.label}
              </Link>
            ))}
            {onSignOut ? (
              <button onClick={onSignOut} type="button">
                Sign out
              </button>
            ) : null}
          </nav>
        </aside>
        <section className="account-content" aria-labelledby="account-content-title">
          <div className="account-content__intro">
          <p className="eyebrow">Mealora / Account</p>
            <h2 id="account-content-title">
              {navItems.find((item) => item.id === section)?.label}
            </h2>
          </div>
          {children}
        </section>
      </main>
      <Footer />
    </div>
  );
}

function Overview({ profile }: { profile: CustomerProfile }) {
  const { orders, loading: ordersLoading } = useOrders();
  const [reports, setReports] = useState<SupportReport[]>([]);
  useEffect(() => {
    const refresh = () => setReports(listSupportReports());
    refresh();
    window.addEventListener(SUPPORT_REPORT_UPDATED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener(SUPPORT_REPORT_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const recentOrders = orders.slice(0, 3);
  return (
    <div className="account-dashboard">
      <section className="account-card account-identity-card account-identity-card--hero">
        <Avatar name={profile.displayName ?? profile.email ?? "Food lover"} />
        <div className="account-identity-card__copy">
          <p className="eyebrow">Your Mealora account</p>
          <h3>{profile.displayName || "Food lover"}</h3>
          <p>{profile.email || "Email not provided"}</p>
          <small>{profile.phone || "Add a phone number for smoother delivery updates"}</small>
        </div>
        <div className="account-identity-card__action">
          <span className="status-badge">{profile.status}</span>
          <Link className="button button--secondary" href="/account/profile">
            Edit profile
          </Link>
        </div>
      </section>
      <div className="account-dashboard-grid">
        <div className="account-stack">
          <section className="account-card account-shortcuts">
            <div className="account-section-heading">
              <div>
                <p className="eyebrow">Quick access</p>
                <h3>Make your next order easier</h3>
              </div>
            </div>
            <div className="account-link-grid account-link-grid--dashboard">
              <AccountShortcut
                href="/account/orders"
                label="My orders"
                detail="Track deliveries and reorder favourites"
                marker="01"
              />
              <AccountShortcut
                href="/account/addresses"
                label="Saved addresses"
                detail="Keep delivery details ready"
                marker="02"
              />
              <AccountShortcut
                href="/account/profile"
                label="Profile details"
                detail="Name, contact and photo"
                marker="03"
              />
              <AccountShortcut
                href="/account/security"
                label="Security"
                detail="Providers and verification"
                marker="04"
              />
            </div>
          </section>
          <RecentOrders orders={recentOrders} loading={ordersLoading} />
          <SupportReportHistory reports={reports} />
        </div>
        <aside className="account-dashboard-aside">
          <section className="account-card account-aside-card">
            <p className="eyebrow">Delivery ready</p>
            <h3>Good food, fewer forms.</h3>
            <p>Save a home or work address once, then get back to choosing what sounds good.</p>
            <Link className="text-button" href="/account/addresses">
              Manage addresses →
            </Link>
          </section>
          <section className="account-card account-aside-card account-aside-card--tinted">
            <p className="eyebrow">Account protection</p>
            <h3>Keep your sign-in secure.</h3>
            <p>Review your connected provider and email verification status.</p>
            <Link className="text-button" href="/account/security">
              Review security →
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

function SupportReportHistory({ reports }: { reports: SupportReport[] }) {
  const [openReportId, setOpenReportId] = useState<string | null>(null);
  return (
    <section className="account-card account-recent-orders" aria-labelledby="support-history-title">
      <div className="account-section-heading"><div><p className="eyebrow">Support</p><h3 id="support-history-title">Report history</h3></div><span className="account-note">{reports.length} {reports.length === 1 ? "report" : "reports"}</span></div>
      {reports.length ? <div className="account-order-preview">{reports.slice(0, 5).map((report) => { const isOpen = openReportId === report.id; return <article className={`account-order-row account-report-row ${isOpen ? "account-report-row--open" : ""}`} key={report.id}><div className="account-order-row__main"><div><strong>{report.category === "ORDER_ISSUE" ? "Order issue" : "Support request"}</strong><span>{report.orderNumber} · {report.message}</span></div>{isOpen && <div className="account-report-details"><span>Report status: {report.status.replaceAll("_", " ")}</span><span>Submitted {new Date(report.createdAt).toLocaleString("en-IN")}</span></div>}</div><div className="account-report-actions"><span className="account-report-status">{report.status.replaceAll("_", " ")}</span><button type="button" className="account-report-open" onClick={() => setOpenReportId(isOpen ? null : report.id)} aria-expanded={isOpen}>{isOpen ? "Close" : "Open"}</button></div></article>; })}</div> : <p className="account-note">No support reports yet. Reports you submit from an order will appear here immediately.</p>}
    </section>
  );
}

function AccountShortcut({
  href,
  label,
  detail,
  marker,
}: {
  href: string;
  label: string;
  detail: string;
  marker: string;
}) {
  return (
    <Link className="account-link-card" href={href}>
      <span className="account-link-card__marker">{marker}</span>
      <strong>{label}</strong>
      <span>{detail}</span>
      <span className="account-link-card__arrow" aria-hidden="true">
        <ArrowRightIcon />
      </span>
    </Link>
  );
}

function RecentOrders({ orders, loading }: { orders: CustomerOrder[]; loading: boolean }) {
  return (
    <section className="account-card account-recent-orders">
      <div className="account-section-heading">
        <div>
          <p className="eyebrow">Order history</p>
          <h3>Recent orders</h3>
        </div>
        <Link className="text-button" href="/account/orders">
          View all →
        </Link>
      </div>
      {loading ? (
        <p className="account-note">Loading your recent orders…</p>
      ) : orders.length ? (
        <div className="account-order-preview">
          {orders.map((order) => (
            <AccountOrderRow key={order.id} order={order} />
          ))}
        </div>
      ) : (
        <div className="account-empty account-empty--inline">
          <p>No orders in this browser session yet.</p>
          <Link className="text-button" href="/discover">
            Browse restaurants →
          </Link>
        </div>
      )}
    </section>
  );
}

function AccountOrderRow({ order }: { order: CustomerOrder }) {
  const active = !isTerminalOrderStatus(order.status);
  return (
    <article className="account-order-row">
      <div className="account-order-row__main">
        <div>
          <strong>{order.merchant.name}</strong>
          <span>
            {order.items.length} {order.items.length === 1 ? "item" : "items"} ·{" "}
            {formatCartMoney(order.totals.finalTotalMinor)}
          </span>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      <span className="account-order-row__meta">
        {order.orderNumber} · {order.placedAtLabel}
      </span>
      <span className="account-order-row__placed-time">
        Placed {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(order.placedAt))}
      </span>
      <Link
        className="account-order-row__link"
        href={active ? orderTrackingHref(order.id) : orderDetailHref(order.id)}
      >
        {active ? "Track order" : "View order"} <ArrowRightIcon aria-hidden="true" />
      </Link>
    </article>
  );
}

function ProfileEditor({
  profile,
  onSaved,
}: {
  profile: CustomerProfile;
  onSaved: (profile: CustomerProfile) => void;
}) {
  const [name, setName] = useState(profile.displayName ?? "");
  const [email, setEmail] = useState(profile.email ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [photo, setPhoto] = useState("");
  const [photoDraft, setPhotoDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const storedPhoto = window.localStorage.getItem("food-delivery.profile-photo") ?? "";
    setPhoto(storedPhoto);
    setPhotoDraft(storedPhoto);
  }, []);

  function beginEditing() {
    setName(profile.displayName ?? "");
    setEmail(profile.email ?? "");
    setPhone(profile.phone ?? "");
    setPhotoDraft(photo);
    setError("");
    setMessage("");
    setEditing(true);
  }

  function cancelEditing() {
    setName(profile.displayName ?? "");
    setEmail(profile.email ?? "");
    setPhone(profile.phone ?? "");
    setPhotoDraft(photo);
    setError("");
    setEditing(false);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    setError("");
    setMessage("");
    const normalizedName = name.trim().replace(/\s+/g, " ");
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedPhone = phone.trim();
    if (normalizedName.length < 2 || normalizedName.length > 120)
      return setError("Enter a name between 2 and 120 characters.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail))
      return setError("Enter a valid email address.");
    if (!/^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(normalizedPhone.replace(/[()\s-]/g, "")))
      return setError("Enter a valid Indian mobile number.");
    if (normalizedEmail !== (profile.email ?? "") || normalizedPhone !== (profile.phone ?? "")) {
      setError(
        "Email and phone changes require verification through your connected sign-in provider.",
      );
      return;
    }
    setSaving(true);
    try {
      const next = await customerAccountService.updateProfile({ displayName: normalizedName });
      if (photoDraft !== photo) {
        if (photoDraft) window.localStorage.setItem("food-delivery.profile-photo", photoDraft);
        else window.localStorage.removeItem("food-delivery.profile-photo");
        setPhoto(photoDraft);
      }
      onSaved(next);
      setMessage("Profile saved.");
      setEditing(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Profile could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  function updatePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
      return setError("Use a JPG, PNG or WebP image.");
    if (file.size > 5 * 1024 * 1024) return setError("Choose an image smaller than 5 MB.");
    const reader = new FileReader();
    reader.onload = () => {
      const value = String(reader.result);
      setPhotoDraft(value);
      setError("");
    };
    reader.readAsDataURL(file);
  }

  return (
    <form className="profile-page" onSubmit={save}>
      <div className="profile-page__columns">
        <div className="account-stack">
          <section className="account-card profile-identity-card">
            <div className="profile-identity-card__photo">
              <Avatar
                name={name || profile.email || "Food lover"}
                photo={editing ? photoDraft : photo}
              />
              {editing ? <span className="profile-photo-card__hint">Preview</span> : null}
            </div>
            <div className="profile-identity-card__body">
              <p className="eyebrow">Personal identity</p>
              <h3>{profile.displayName || "Food lover"}</h3>
              <p className="profile-identity-card__contact">
                {profile.email || "Email not provided"}
              </p>
              <p className="profile-identity-card__contact">
                {profile.phone || "Phone number not provided"}
              </p>
              <div className="profile-identity-card__actions">
                {editing ? (
                  <>
                    <label className="button button--secondary" htmlFor="profile-photo">
                      {photoDraft ? "Replace photo" : "Add photo"}
                      <input
                        accept="image/jpeg,image/png,image/webp"
                        id="profile-photo"
                        onChange={updatePhoto}
                        type="file"
                      />
                    </label>
                    {photoDraft ? (
                      <button
                        className="text-button"
                        onClick={() => setPhotoDraft("")}
                        type="button"
                      >
                        Remove photo
                      </button>
                    ) : null}
                  </>
                ) : (
                  <button className="button button--primary" onClick={beginEditing} type="button">
                    Edit profile
                  </button>
                )}
              </div>
              <p className="account-note">
                Photos are kept in this frontend environment until media storage is connected.
              </p>
            </div>
          </section>
          {editing ? (
            <section className="account-card account-form-card profile-form-card">
              <div className="account-section-heading">
                <div>
                  <p className="eyebrow">Personal information</p>
                  <h3>Edit your details</h3>
                </div>
                <span className="profile-edit-state">Editing</span>
              </div>
              <label className="account-field">
                Full name
                <input
                  autoComplete="name"
                  maxLength={120}
                  onChange={(event) => setName(event.target.value)}
                  value={name}
                />
              </label>
              <label className="account-field">
                Email
                <input
                  autoComplete="email"
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  value={email}
                />
              </label>
              <label className="account-field">
                Phone number
                <input
                  autoComplete="tel"
                  inputMode="tel"
                  onChange={(event) => setPhone(event.target.value)}
                  type="tel"
                  value={phone}
                />
              </label>
              <p className="account-note">
                Email and phone changes require verification and are not silently persisted.
              </p>
              {error ? <AuthError>{error}</AuthError> : null}
              {message ? (
                <p className="account-success" role="status">
                  {message}
                </p>
              ) : null}
              <div className="profile-form-actions">
                <button className="button button--primary" disabled={saving} type="submit">
                  {saving ? "Saving…" : "Save changes"}
                </button>
                <button
                  className="button button--secondary"
                  disabled={saving}
                  onClick={cancelEditing}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </section>
          ) : (
            <section className="account-card profile-details-card">
              <div className="account-section-heading">
                <div>
                  <p className="eyebrow">Personal information</p>
                  <h3>Your details</h3>
                </div>
                <button className="text-button" onClick={beginEditing} type="button">
                  Edit →
                </button>
              </div>
              <dl className="profile-details-list">
                <div>
                  <dt>Full name</dt>
                  <dd>{profile.displayName || "Not added yet"}</dd>
                </div>
                <div>
                  <dt>Email</dt>
                  <dd>{profile.email || "Not added yet"}</dd>
                </div>
                <div>
                  <dt>Phone number</dt>
                  <dd>{profile.phone || "Not added yet"}</dd>
                </div>
              </dl>
              {message ? (
                <p className="account-success" role="status">
                  {message}
                </p>
              ) : null}
            </section>
          )}
        </div>
        <aside className="profile-page__aside">
          <section className="account-card profile-verification-card">
            <p className="eyebrow">Verification</p>
            <h3>Account signals</h3>
            <div className="profile-verification-row">
              <span>Email</span>
              <strong className={profile.email ? "is-set" : "is-pending"}>
                {profile.email ? "Added" : "Needs attention"}
              </strong>
            </div>
            <div className="profile-verification-row">
              <span>Phone</span>
              <strong className={profile.phone ? "is-set" : "is-pending"}>
                {profile.phone ? "Added" : "Needs attention"}
              </strong>
            </div>
            <p>Verification is handled through your connected Firebase sign-in flow.</p>
            <Link className="text-button" href="/account/security">
              Review security →
            </Link>
          </section>
          <section className="account-card profile-guidance-card">
            <p className="eyebrow">A smoother checkout</p>
            <h3>Keep your contact details current.</h3>
            <p>
              We use them to keep delivery updates and account recovery clear. Changes to contact
              details always require verification.
            </p>
          </section>
        </aside>
      </div>
    </form>
  );
}

function Security({ profile }: { profile: CustomerProfile }) {
  const { user, signOut } = useAuthSession();
  const providers =
    user?.providerData.map((provider) => provider.providerId.replace("firebase", "Email")) ?? [];
  return (
    <div className="account-stack account-security">
      <section className="account-card account-security-card account-security-card--status">
        <p className="eyebrow">Account status</p>
        <h3>{profile.status}</h3>
        <p>
          Your application identity is protected by Firebase Authentication and the server-side user
          record.
        </p>
      </section>
      <section className="account-card account-security-card">
        <h3>Connected sign-in methods</h3>
        <ul className="account-list">
          {providers.length ? (
            providers.map((provider) => <li key={provider}>{provider}</li>)
          ) : (
            <li>Provider details are loading</li>
          )}
        </ul>
        <p className="account-note">
          Password changes and provider changes stay inside the connected Firebase flow.
        </p>
        <Link className="button button--secondary" href="/forgot-password">
          Reset password
        </Link>
      </section>
      <section className="account-card account-security-card">
        <h3>Email verification</h3>
        <p>
          {user?.emailVerified
            ? "Your email is verified."
            : "Your email is not verified yet. Use the verification flow to request another link."}
        </p>
        <Link className="text-button" href="/verify">
          Open verification
        </Link>
      </section>
      <button
        className="button button--secondary account-signout"
        onClick={() => void signOut()}
        type="button"
      >
        Sign out
      </button>
    </div>
  );
}

function AddressesEditor({
  addresses,
  onChange,
}: {
  addresses: SavedAddress[];
  onChange: (addresses: SavedAddress[]) => void;
}) {
  const { setManualLocation } = useCustomerLocation();
  const [editing, setEditing] = useState<SavedAddress | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const defaultAddress = addresses.find((address) => address.isDefault) ?? addresses[0];
    if (defaultAddress) {
      setManualLocation(formatSavedAddress(defaultAddress));
    }
  }, [addresses, setManualLocation]);
  async function reload() {
    onChange(await customerAccountService.listAddresses());
  }
  async function remove(id: string) {
    await customerAccountService.removeAddress(id);
    await reload();
  }
  async function makeDefault(id: string) {
    await customerAccountService.setDefaultAddress(id);
    await reload();
  }
  return (
    <div className="account-stack">
      <div className="account-section-actions">
        <p>Only your authenticated customer account can access these addresses.</p>
        <button
          className="button button--primary"
          onClick={() => {
            setEditing(null);
            setShowForm(true);
          }}
          type="button"
        >
          Add address
        </button>
      </div>
      {error ? <AuthError>{error}</AuthError> : null}
      {!addresses.length && !showForm ? (
        <section className="account-card account-empty">
          <h3>No saved addresses yet</h3>
          <p>Add a home, work or custom delivery location for faster checkout.</p>
        </section>
      ) : null}
      {addresses.map((address) => (
        <section className="account-card address-card" key={address.id}>
          <div>
            <span className="address-label">{address.label}</span>
            {address.isDefault ? <span className="status-badge">Default</span> : null}
            <h3>{address.recipientName}</h3>
            <p>
              {address.addressLine1}
              {address.addressLine2 ? `, ${address.addressLine2}` : ""}
              <br />
              {address.city}, {address.state} {address.postalCode}
            </p>
            <small>{address.phone}</small>
          </div>
          <div className="address-actions">
            <button
              className="text-button"
              onClick={() => {
                setEditing(address);
                setShowForm(true);
              }}
              type="button"
            >
              Edit
            </button>
            {!address.isDefault ? (
              <button
                className="text-button"
                onClick={() => void makeDefault(address.id)}
                type="button"
              >
                Make default
              </button>
            ) : null}
            <button
              className="text-button text-button--danger"
              onClick={() => void remove(address.id)}
              type="button"
            >
              Delete
            </button>
          </div>
        </section>
      ))}
      {showForm ? (
        <AddressForm
          address={editing}
          onClose={() => setShowForm(false)}
          onSaved={async () => {
            setShowForm(false);
            await reload();
          }}
          onError={setError}
        />
      ) : null}
    </div>
  );
}

function formatSavedAddress(address: Pick<SavedAddress, "addressLine1" | "addressLine2" | "locality" | "city" | "state" | "postalCode">) {
  return [address.addressLine1, address.addressLine2, address.locality, address.city, address.state, address.postalCode]
    .filter(Boolean)
    .join(", ");
}

function AddressForm({
  address,
  onClose,
  onSaved,
  onError,
}: {
  address: SavedAddress | null;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onError: (error: string) => void;
}) {
  const { requestCurrentLocation, setManualLocation, status: locationStatus } = useCustomerLocation();
  const [draft, setDraft] = useState<SavedAddressInput>({
    label: address?.label ?? "HOME",
    recipientName: address?.recipientName ?? "",
    phone: address?.phone ?? "",
    addressLine1: address?.addressLine1 ?? "",
    addressLine2: address?.addressLine2 ?? "",
    city: address?.city ?? "",
    state: address?.state ?? "",
    postalCode: address?.postalCode ?? "",
    countryCode: address?.countryCode ?? "IN",
    source: address?.source ?? "MANUAL",
    isDefault: address?.isDefault ?? false,
  });
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState("");
  const [locationMessageTone, setLocationMessageTone] = useState<"success" | "error" | "note">(
    "note",
  );
  const [locationSource, setLocationSource] = useState<SavedAddressInput["source"]>(
    address?.source ?? "MANUAL",
  );
  function set<K extends keyof SavedAddressInput>(key: K, value: SavedAddressInput[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }
  async function fillFromCurrentLocation() {
    setLocating(true);
    setLocationMessage("");
    try {
      const nextLocation = await requestCurrentLocation();
      if (!nextLocation) {
        setLocationMessage(
          "Location access was denied or unavailable. You can enter your address manually.",
        );
        setLocationMessageTone("error");
        return;
      }
      setDraft((current) => ({
        ...current,
        addressLine1: nextLocation.addressLine1 ?? current.addressLine1,
        addressLine2:
          nextLocation.locality ??
          nextLocation.area ??
          nextLocation.district ??
          current.addressLine2,
        city: nextLocation.city ?? current.city,
        postalCode: nextLocation.postalCode ?? current.postalCode,
        source: "CURRENT_LOCATION",
        state: nextLocation.region ?? nextLocation.state ?? current.state,
      }));
      setLocationSource("CURRENT_LOCATION");
      setLocationMessage(
        nextLocation.accuracy && nextLocation.accuracy > 100
          ? "Current location found. It may be approximate, so please review the address."
          : "Current location found. Please review the address before saving.",
      );
      setLocationMessageTone("success");
    } catch {
      setLocationMessage("We could not find your location. You can enter your address manually.");
      setLocationMessageTone("error");
    } finally {
      setLocating(false);
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    onError("");
    try {
      const nextDraft = { ...draft, source: locationSource };
      if (address) await customerAccountService.updateAddress(address.id, nextDraft);
      else await customerAccountService.createAddress(nextDraft);
      setManualLocation(formatSavedAddress(nextDraft));
      await onSaved();
    } catch (reason) {
      onError(reason instanceof Error ? reason.message : "Address could not be saved.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <form className="account-card account-form-card" onSubmit={submit}>
      <div className="account-section-actions">
        <h3>{address ? "Edit address" : "Add address"}</h3>
        <button className="text-button" onClick={onClose} type="button">
          Close
        </button>
      </div>
      <div className="account-location-action">
        <button
          aria-busy={locating}
          className="button button--secondary account-location-action__button"
          disabled={locating || locationStatus === "DENIED"}
          onClick={() => void fillFromCurrentLocation()}
          type="button"
        >
          <LocationIcon />
          {locating ? "Finding your location…" : "Use my current location"}
        </button>
        <p>Fill this address automatically. You can review and edit it before saving.</p>
        {locationMessage ? (
          <p
            className={`account-location-action__message account-location-action__message--${locationMessageTone}`}
            role="status"
          >
            {locationMessage}
          </p>
        ) : null}
      </div>
      <div className="account-form-grid">
        <label className="account-field">
          Label
          <select
            onChange={(event) => set("label", event.target.value as SavedAddressInput["label"])}
            value={draft.label}
          >
            <option value="HOME">Home</option>
            <option value="WORK">Work</option>
            <option value="OTHER">Other</option>
          </select>
        </label>
        <label className="account-field">
          Recipient name
          <input
            onChange={(event) => set("recipientName", event.target.value)}
            value={draft.recipientName}
          />
        </label>
        <label className="account-field">
          Phone
          <input onChange={(event) => set("phone", event.target.value)} value={draft.phone} />
        </label>
        <label className="account-field">
          Address line
          <input
            onChange={(event) => set("addressLine1", event.target.value)}
            value={draft.addressLine1}
          />
        </label>
        <label className="account-field">
          Apartment / landmark
          <input
            onChange={(event) => set("addressLine2", event.target.value)}
            value={draft.addressLine2 ?? ""}
          />
        </label>
        <label className="account-field">
          City
          <input onChange={(event) => set("city", event.target.value)} value={draft.city} />
        </label>
        <label className="account-field">
          State
          <input onChange={(event) => set("state", event.target.value)} value={draft.state} />
        </label>
        <label className="account-field">
          Postal code
          <input
            inputMode="numeric"
            maxLength={6}
            onChange={(event) => set("postalCode", event.target.value)}
            value={draft.postalCode}
          />
        </label>
      </div>
      <label className="account-check">
        <input
          checked={draft.isDefault ?? false}
          onChange={(event) => set("isDefault", event.target.checked)}
          type="checkbox"
        />{" "}
        Set as default address
      </label>
      <button className="button button--primary" disabled={saving} type="submit">
        {saving ? "Saving…" : "Save address"}
      </button>
    </form>
  );
}

function Avatar({ name, photo }: { name: string; photo?: string }) {
  const initial = name.trim().charAt(0).toLocaleUpperCase() || "F";
  return photo ? (
    <Image
      alt={`${name} profile`}
      className="account-avatar"
      height={78}
      src={photo}
      unoptimized
      width={78}
    />
  ) : (
    <span
      aria-label={`${name} profile`}
      className="account-avatar account-avatar--fallback"
      role="img"
    >
      {initial}
    </span>
  );
}

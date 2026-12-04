import Link from "next/link";
import styles from "./frontend-review.module.css";

const groups = [
  {
    label: "CUSTOMER",
    className: "customer",
    entry: "/",
    routes: [
      ["Landing", "/"],
      ["Login", "/login"],
      ["Signup", "/signup"],
      ["Verify", "/verify"],
      ["Forgot password", "/forgot-password"],
      ["Reset password", "/reset-password"],
      ["Complete profile", "/complete-profile"],
      ["Discovery", "/discover"],
      ["Restaurant detail", "/restaurants/merchant-spice-garden"],
      ["Cart", "/cart"],
      ["Checkout", "/checkout"],
      ["Order confirmation", "/order-confirmation"],
      ["Order history", "/orders"],
      ["Order detail", "/orders/DEMO-10484"],
      ["Live tracking", "/orders/DEMO-10484/tracking"],
    ],
  },
  {
    label: "MERCHANT",
    className: "merchant",
    entry: "/merchant",
    routes: [
      ["Dashboard", "/merchant"],
      ["Onboarding", "/merchant/onboarding"],
      ["Profile", "/merchant/profile"],
      ["Menu", "/merchant/menu"],
      ["Menu categories", "/merchant/menu/categories"],
      ["Menu items", "/merchant/menu/items"],
      ["Orders", "/merchant/orders"],
      ["Order detail", "/merchant/orders/DEMO-10484"],
      ["Offers", "/merchant/offers"],
      ["Staff", "/merchant/staff"],
      ["Sales", "/merchant/sales"],
      ["Earnings", "/merchant/earnings"],
      ["Documents", "/merchant/documents"],
      ["Settings", "/merchant/settings"],
    ],
  },
  {
    label: "WORKER",
    className: "worker",
    entry: "/worker",
    routes: [
      ["Dashboard", "/worker"],
      ["Orders", "/worker/orders"],
      ["Order detail", "/worker/orders/DEMO-10484"],
      ["Tasks", "/worker/tasks"],
      ["Profile", "/worker/profile"],
    ],
  },
  {
    label: "DELIVERY PARTNER",
    className: "delivery",
    entry: "/delivery",
    routes: [
      ["Dashboard", "/delivery"],
      ["Requests", "/delivery/requests"],
      ["Active delivery", "/delivery/active"],
      ["History", "/delivery/history"],
      ["Earnings", "/delivery/earnings"],
      ["Profile", "/delivery/profile"],
      ["Documents", "/delivery/documents"],
    ],
  },
  {
    label: "PLATFORM OWNER / ADMIN",
    className: "admin",
    entry: "/admin",
    routes: [
      ["Dashboard", "/admin"],
      ["Approvals", "/admin/approvals"],
      ["Configuration", "/admin/configuration"],
      ["Categories", "/admin/categories"],
      ["Service zones", "/admin/service-zones"],
      ["Fees", "/admin/fees"],
      ["Taxes", "/admin/taxes"],
      ["Offers", "/admin/offers"],
      ["Feature flags", "/admin/feature-flags"],
      ["Notifications", "/admin/notifications"],
      ["Integrations", "/admin/integrations"],
      ["Platform health", "/admin/platform-health"],
      ["Audit", "/admin/audit"],
      ["Security", "/admin/security"],
      ["Content", "/admin/content"],
    ],
  },
] as const;

export function FrontendReviewPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">
          <span>FD</span> FOOD / DELIVERY
        </Link>
        <span className={styles.kicker}>PRE-BACKEND / REVIEW INDEX</span>
      </header>
      <section className={styles.hero}>
        <p className={styles.eyebrow}>FRONTEND REVIEW MODE</p>
        <h1>Every surface, one click away.</h1>
        <p>Mock data only · Backend not connected · No authentication or RBAC is active.</p>
        <div className={styles.roleSwitches}>
          <Link href="/">Customer</Link>
          <Link href="/merchant">Merchant</Link>
          <Link href="/worker">Worker</Link>
          <Link href="/delivery">Delivery Partner</Link>
          <Link href="/admin">Admin</Link>
        </div>
      </section>
      <div className={styles.grid}>
        {groups.map((group) => (
          <section className={`${styles.group} ${styles[group.className]}`} key={group.label}>
            <div className={styles.groupHead}>
              <div>
                <p className={styles.eyebrow}>{group.label}</p>
                <h2>{group.routes.length} routes</h2>
              </div>
              <Link href={group.entry}>Open portal ↗</Link>
            </div>
            <nav aria-label={`${group.label} review routes`}>
              {group.routes.map(([label, href]) => (
                <Link href={href} key={href}>
                  <span>{label}</span>
                  <small>{href}</small>
                  <b aria-hidden="true">↗</b>
                </Link>
              ))}
            </nav>
          </section>
        ))}
      </div>
      <footer className={styles.footer}>
        Review-only route index · All actions remain frontend-only and non-authoritative.
      </footer>
    </main>
  );
}

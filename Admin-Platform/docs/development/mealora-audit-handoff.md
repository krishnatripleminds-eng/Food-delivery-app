# Mealora application audit handoff

Date: 2026-10-12

This audit preserves the existing dirty worktree. Backend/API, database,
security, and test changes are in scope for Codex. Frontend source files were
not changed; visual and interaction follow-ups below are for NVIDIA Nemotron.

## Verified backend and platform behavior

- The API suite passes 23 files and 98 tests with the disposable database,
  including persisted Finance, Settlement Readiness, payment idempotency,
  restaurant publication, and the complete customer-to-merchant-to-delivery
  lifecycle.
- Finance and Settlement endpoints reject anonymous requests with `401` and
  enforce the server-side Admin role check. The configured Admin account was
  authenticated against Firebase and successfully read Finance, Settlement,
  and restaurant-admin responses.
- Finance calculations use recorded order snapshots and payment records. GMV,
  historical platform fees, payment status totals, refunds, and COD value are
  kept as separate values. COD value and delivered COD counts remain explicitly
  unconfirmed collections.
- The disposable `food_delivery_test` database was migrated, used for the
  persisted tests, and left with zero users, orders, or payments. The existing
  `food_delivery` database was not used for fixtures or destructive tests.
- Health returned `200`; an allowed local CORS preflight returned `204`; an
  unapproved origin received no `Access-Control-Allow-Origin` value; the API
  and web production builds passed.
- A confirmed validation gap was fixed: Admin Finance now validates
  `paymentMethod` against `UPI`, `CARD`, `WALLET`, `NET_BANKING`, and `COD`
  instead of forwarding arbitrary values. A regression assertion covers an
  invalid method.

## Verification limits

- Running the canonical API command without `FINANCE_TEST_DATABASE_URL` reports
  91 passed and 7 skipped tests: the seven persisted integration cases are
  intentionally skipped by the isolated-database guard. Running it with the
  disposable local `food_delivery_test` URL reports 98 passed tests across 23
  files. No coverage was removed to reconcile the counts.
- No non-Admin Firebase test identity was available for a live browser session.
  Non-Admin rejection is covered by service/API tests; a live non-Admin browser
  journey remains unverified.
- No configured payment provider, payout system, COD collection evidence, or
  settlement ledger exists. Capture, refund execution, payout, and cash
  collection were not simulated.
- `pnpm verify` stops at the repository-wide Biome check with 93 errors and 355
  warnings in the pre-existing dirty workspace. Targeted backend Biome,
  TypeScript, Prisma validation, API tests, web tests, and both production
  builds passed independently.

## Frontend handoff for NVIDIA Nemotron

The following are findings from source inspection and unauthenticated route
smoke checks. They are not backend defects and were not edited in this audit.

| Area | Evidence | Priority | Requested follow-up |
| --- | --- | --- | --- |
| Repository lint debt | `pnpm verify` reports formatting/import/non-null and `<img>` findings across existing `apps/web` files and verification scripts | P2 | Run a scoped web Biome cleanup in a separate UI change; preserve behavior |
| Page metadata | Current smoke run confirms `/discover`, `/admin/approvals`, `/partner`, and `/worker` have route titles, but `/admin` and `/delivery` still use the generic title. `/login`, `/signup`, and `/does-not-exist` render duplicated titles such as `Sign in \| Mealora \| Mealora` because the root layout template appends `| Mealora` to page titles that already include the brand. | P2 | Normalize route metadata and the root title template so each document has one intentional title without exposing sensitive state |
| Custom 404 | `/does-not-exist` returns HTTP 404 and renders a `404` heading with `Page not found \| Mealora \| Mealora` | P2 | Remove duplicated branding from the title and keep recovery links/mobile layout intentional |
| Protected route shells | `/account`, `/admin`, `/partner`, and role portals return HTTP 200 shells while unauthenticated; the visible page explains/signposts sign-in | P1 | Confirm this is intentional; if route-level redirects are preferred, align navigation and deep-link return paths |
| Responsive behavior | No authenticated browser run was available for all role portals at 320/375/390/425/768/1024/1280/1440 widths | P1 | Run a viewport matrix, check horizontal overflow, tables, nav drawers, and checkout controls |
| Link/button behavior | Public route smoke checks found no console page errors. Existing role/link scripts pass, but buttons requiring Firebase/API state were not fully exercised without test personas and fixtures | P1 | Run authenticated customer, merchant, delivery, and Admin click-through tests and record network failures |
| Footer/brand links | Source contains `href="#top"` footer branding and external compliance links; these need viewport and keyboard verification | P2 | Confirm anchors, focus states, external target behavior, and mobile wrapping |
| Placeholder/empty states | `/cart` and `/checkout` intentionally show empty/cart-attention states in a clean browser; other role-specific empty/error states require representative accounts | P1 | Verify copy is honest and actionable for empty discovery, orders, finance, delivery, and partner pages |
| Accessibility | Automated route smoke did not replace keyboard, screen-reader, contrast, or focus-order review | P1 | Run axe/keyboard checks on auth, checkout, admin tables, and partner forms |

## Recommended next phase

1. Create disposable Firebase personas (customer, merchant, delivery) in a
   test project or emulator, not the shared development project.
2. Seed only the isolated database with UUID-backed restaurants, menu items,
   addresses, orders, payment attempts, and delivery records.
3. Run browser journeys with request/response capture and assert persisted state
   after each role transition.
4. Keep any UI fixes in a separate Nemotron change; rerun the backend suite
   after frontend integration changes to catch contract regressions.

The persisted merchant approval/publication workflow and a complete customer
checkout → merchant processing → delivery assignment → customer/Admin readback
fixture are covered by the isolated test database. The lifecycle test also
asserts checkout idempotency, merchant ownership isolation, courier ownership
and transition guards, exact immutable pricing snapshots, and final persisted
state. Authenticated browser verification and provider-backed online payment
callbacks remain unavailable because no disposable Firebase personas or payment
provider are configured.

# Reviews and cross-role readiness

## Implemented

- Reviews are stored in PostgreSQL in `OrderReview`; the browser is not an authority and no review is written to local storage.
- The customer identity is derived from the verified Firebase token. A request cannot provide or override `customerId`.
- A review is accepted only for the authenticated customer's order after the order reaches `DELIVERED`.
- Restaurant and delivery ratings are validated server-side from 1 through 5, comments are limited to 500 characters, and the database rejects invalid values.
- A unique order constraint makes review creation idempotent under concurrent requests; a second submission returns `409`.
- Restaurant partners can only read reviews joined through their own `Merchant` record. The response contains review and delivery-partner display data, never bank or identity-document fields.
- The existing delivery assignment and order status transitions remain the source of truth. Delivery rating is linked to the partner assigned to the reviewed order.

## Demo-data boundary

Demo guest orders cannot create verified reviews. They are labelled as previews and the review control is disabled. This prevents seeded or browser-only values from appearing as verified customer feedback.

## Payments, payouts, and location

The platform continues to keep online payment-provider settlement and delivery-partner payouts disabled. Bank details collected during delivery onboarding are restricted to the application/review workflow and are not returned by review or dashboard endpoints. Location sharing remains assignment-scoped and only available to the customer and restaurant parties authorized for that order.

## Verification

- `pnpm typecheck` passes for all workspace packages.
- `pnpm build` passes for API and web production builds.
- `pnpm test` passes: web 207 tests; API 111 tests, with 7 database-gated tests skipped by their existing guard.
- The review migration was applied to the development PostgreSQL database on port 54321.

The repository-wide Biome check still reports pre-existing formatting and lint findings across unrelated legacy files; the new review files are formatted and clean.

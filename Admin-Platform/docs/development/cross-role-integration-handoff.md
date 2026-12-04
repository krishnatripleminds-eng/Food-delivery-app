# Cross-role integration handoff

## Scope verified

The backend now supports the complete restaurant publication gate used by the customer catalog:

`DRAFT → SUBMITTED → UNDER_REVIEW → APPROVED → PUBLISHED/OPEN`

The missing `SUBMITTED → UNDER_REVIEW` transition was added to the Admin approval service. Drafts, rejected applications that have not been resubmitted, and non-admin callers remain blocked.

The persisted integration test in `apps/api/src/restaurants/cross-role.integration.test.ts` runs only when `FINANCE_TEST_DATABASE_URL` points to a local database whose name explicitly contains `test`, `testing`, or `finance`. It verifies merchant submission, Admin review and approval, partner publication, public restaurant/menu visibility, and cross-merchant ownership isolation. It does not seed ordinary development or production data.

## Frontend handoff for Nemotron

No frontend files were changed in this task. The frontend should continue to use the existing APIs and should refresh the partner restaurant state after each approval action. In particular:

- after submission, show `SUBMITTED` and allow the Admin workspace to move it to `UNDER_REVIEW`;
- after approval, keep publication and operational controls separate until the partner explicitly publishes/opens the restaurant;
- customer discovery must rely on the public restaurant/menu endpoints, not cached partner state;
- preserve loading, empty, unauthorized, and error states for each role boundary.

Any visual or client-state defects observed in browser verification should be fixed separately in the frontend; this change intentionally contains no frontend edits.

## Remaining integration coverage

The same test database harness covers Admin Finance and Settlement calculations
plus the persisted customer checkout → merchant processing → delivery assignment
→ customer/Admin readback lifecycle in
`apps/api/src/orders/order-lifecycle.integration.test.ts`. That test is local
and deterministic: it creates UUID-backed records, runs the real repositories
and state transitions, asserts exact totals and final statuses, and tears every
record down. The new `GET /api/v1/admin/orders/:orderId` endpoint is protected
by the existing server-side Admin role check and exposes only order/assignment
correlation fields needed by the Admin workspace.

Customer checkout with a real Firebase identity, payment-provider callbacks,
and authenticated browser verification still require representative disposable
provider/test identities. No payout, refund execution, capture, or settlement
mutation is introduced here.

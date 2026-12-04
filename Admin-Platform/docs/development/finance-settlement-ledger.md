# Finance, settlement readiness, and immutable-ledger proposal

Status: read-only finance/settlement phase. This document records verified
current behavior, test boundaries, unresolved accounting policy, and a future
implementation plan. It does not authorize ledger postings or money movement.

## Verified current implementation

The Admin-only endpoints are:

- `GET /api/v1/admin/finance`
- `GET /api/v1/admin/finance/settlements`

Both authenticate the bearer token server-side, load the current user, require
an active `ADMIN` role, validate date/pagination/filter input, and query the
authoritative payment/order repository. Anonymous and non-Admin requests are
rejected before financial data access. The repository uses server-side filters
and pagination; the browser does not receive the full financial history.

The current financial semantics are deliberately narrower than accounting:

| Value | Current source and meaning |
| --- | --- |
| GMV | `Order.subtotalMinor` for orders that are not `CANCELLED` or `REJECTED`. It includes unpaid, captured, failed, and COD orders. It is not platform revenue. |
| Recorded platform fees | Historical `Order.platformFeeMinor` under the existing eligibility rules. The current fee configuration is never substituted for a missing historical amount. |
| Online payment totals | `Payment.amountMinor` grouped by persisted payment status (`CAPTURED`, `PENDING`/`AUTHORIZED`/`CREATED`, `FAILED`, and `REFUNDED`). Order status alone is not evidence of payment success. |
| Recorded refunds | `Payment.status = REFUNDED` and the amount recorded on that payment. This is not a claim that a provider-side refund was completed beyond the supported record. |
| COD value | `Order.totalMinor` for eligible COD orders. It is value awaiting collection evidence, not cash received. A delivered COD order is not marked collected. |
| Settlement eligibility | A single captured payment whose amount and currency match the order, for a non-cancelled/non-rejected supported INR order. Duplicate captures, mismatches, uncaptured online attempts, and missing refund evidence are surfaced as exclusions/signals. |
| Net merchant payable | `UNAVAILABLE`. Merchant entitlement rules, COD collection evidence, payout history, and a settlement policy are not implemented. |

`PaymentAuditEvent` is an operational/payment audit trail. It is not an
immutable double-entry accounting ledger and must not be treated as one.
Webhook idempotency and provider-event uniqueness constraints remain in force.

## Verification and test boundary

The backend regression suite asserts exact aggregate values, historical
fee/refund/COD semantics, settlement exclusion counts/reasons, pagination and
filter parameter propagation, empty datasets, anonymous access, non-Admin
access, and inactive-account rejection. Repository tests use mocked query
results to prove mapping without writing fabricated transactions to a live
database.

The persisted integration suite is
`apps/api/src/payments/finance.integration.test.ts`. It is disabled unless
`FINANCE_TEST_DATABASE_URL` is explicitly supplied. Before connecting it fails
closed unless the URL points to a local host and a database name containing
`test`, `testing`, or `finance`; it never falls back to `DATABASE_URL`. The
fixture creates two merchants/restaurants and deterministic captured, pending,
failed, refunded, COD, cancelled, amount-mismatch, currency-mismatch, and
duplicate-capture records. It deletes only the generated UUIDs in teardown.

Example disposable run (PowerShell):

```powershell
$env:FINANCE_TEST_DATABASE_URL = "postgresql://finance_test:password@127.0.0.1:55433/finance_test?schema=public"
pnpm --filter @food-delivery/database migrate:deploy
pnpm --filter @food-delivery/api run test:finance:integration
```

The suite must use a separately created test database/container; it must not
reuse the ordinary development database or a production URL. The verified run
used a disposable PostgreSQL container and passed all four persisted scenarios.
Authenticated browser verification remains separate: no supported Admin
browser credentials or seeded application session are included in this
checkout, so browser success is not claimed. Live anonymous requests return
`401` and service tests verify the Admin boundary.

During the persisted run, Settlement eligibility incorrectly counted a captured
payment in USD against an INR order because the query checked the order
currency but not the payment currency. The query now requires zero captured
currency mismatches for eligible amounts and historical fees; the integration
fixture and repository regression test retain this case.

## Accounting decisions still required

The following rules are intentionally unresolved. No percentage, tax rate,
deduction, settlement schedule, or net-payable formula is invented here.

1. **Merchant entitlement and platform fees:** define whether entitlement is
   based on gross, discounts, tax, delivery, or net collected amounts; define
   fee ownership, effective dates, and refund reversals.
2. **Discounts and promotions:** identify who funds each discount and whether
   the merchant, platform, or customer bears it; preserve campaign provenance.
3. **Tax:** define tax jurisdiction, inclusive/exclusive treatment, rounding,
   and liability accounts.
4. **Delivery fees:** define customer charge, courier/merchant share, platform
   share, taxes, and refund behavior.
5. **Refunds:** define full/partial refund allocation across food, platform
   fee, tax, delivery, discount funding, and merchant entitlement; define
   late refunds and provider reversals.
6. **COD evidence:** define acceptable collection evidence, collector, timing,
   cash reconciliation, shortages, and delivered-but-uncollected handling.
7. **Payouts:** define payout records, period close, duplicate-payout key,
   reversals, and provider settlement evidence.
8. **Periods and time:** define settlement boundaries, business timezone,
   late captures, refunds posted after the original period, and cut-off rules.
9. **Currency and rounding:** define supported currencies, FX policy (if any),
   integer minor units, tax/fee rounding order, and mismatch tolerance.
10. **Provider disputes:** define authorization reversals, chargebacks,
    disputes, recoveries, and their relationship to merchant entitlement.
11. **Historical data:** decide which legacy orders/payments can be mapped
    deterministically and how exceptions are approved and retained.

## Proposed immutable ledger architecture

After the policies above are approved, use an insert-only journal rather than
turning payment or order rows into accounting records. A proposed journal entry
has a UUID `entry_id`, account classification, debit/credit side (or signed
minor-unit amount with a database invariant), integer `amount_minor`, ISO
currency, optional merchant, source type/id, source event id, posting reason,
event/posted timestamps, and provenance metadata/hash. A balanced journal groups
lines under a journal id and enforces equal debits and credits per currency.

Source events (captured payment, approved refund, approved fee event, verified
COD collection, and later payout evidence) are the business-event inputs.
Ledger lines are the accounting source of truth after posting; current
`Order`/`Payment` rows remain operational projections and correlation sources.
No line may be updated or deleted after posting. Database privileges and
insert-only triggers should reject mutation; corrections use a compensating
reversal journal that references the original entry and records the approver,
reason, and source event.

Every source event must have a unique provider/application event key and every
posting must have a unique `(source_type, source_id, source_event_id,
posting_reason)` key. Posting and marking the source event processed occur in
one database transaction, with retry-safe conflict handling. If provider
delivery is asynchronous, an outbox/inbox record can make the transaction and
retry boundary explicit. Concurrent workers must lock or conflict on the same
idempotency key rather than create duplicate entries.

Reconciliation compares the journal to operational payment records, historical
order fees, recorded refunds, verified COD collections, and eventually payout
records. A mismatch is reported for investigation; it is never corrected by
silently changing an order, payment, or ledger line.

Historical backfill is safe only where the approved policy and source records
determine a unique posting. It requires a dry run, source-to-entry provenance,
balanced totals, exception quarantine, replay protection, and independent
reconciliation before any posting is committed. Ambiguous legacy rows remain
unposted and visible as exceptions.

## Phased implementation plan

**Phase A — policy:** resolve entitlement, fee, discount, tax, delivery, refund,
COD, payout, period, currency, dispute, and historical-data decisions above.

**Phase B — ledger foundation:** implement approved journal/line models,
insert-only controls, reversal semantics, source-event idempotency, balanced
currency constraints, and transactional retry behavior.

**Phase C — authoritative postings:** connect only approved source events to
ledger posting transactions; keep unsupported captures, refunds, COD evidence,
and payouts unavailable rather than inventing entries.

**Phase D — historical migration:** classify deterministic legacy records,
dry-run and reconcile, quarantine exceptions, then execute an auditable,
replay-safe backfill with approvals.

**Phase E — reconciliation and settlement periods:** derive period reports and
merchant entitlements from the ledger, reconcile payments/refunds/COD/payouts,
and expose traceable discrepancy states.

**Phase F — payout controls:** design payout batches, duplicate prevention,
approval, provider evidence, reversals, and monitoring only after the ledger and
period calculations have been validated.

## Explicit non-goals for this phase

This phase adds no ledger tables or persistent postings, payout execution, bank
transfers, settlement finalization, payment capture, refund execution, COD
collection confirmation, manual financial overrides, or automatic corrections.
Existing orders, payments, webhook state, and frontend files remain unchanged.

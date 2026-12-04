# Settlement and payout policy

The platform now records merchant settlements as an auditable, database-backed workflow. This is a settlement record, not an instruction to move money.

## Eligibility

- Online orders are eligible only when exactly one payment attempt is `CAPTURED`, its amount and currency match the order, and the order is not cancelled or rejected.
- COD orders are eligible only after an administrator records collection evidence against the order. Evidence includes a type, optional reference, amount, currency, actor, and timestamp.
- Delivery-partner payouts remain disabled. The settlement workflow creates merchant payable records only.

## Merchant payable calculation

For each eligible order, merchant gross is `max(0, subtotal - discount)`. The platform fee and recorded refund amount are deducted. Delivery fees, taxes, and customer-facing totals are not treated as merchant revenue.

## Controls

An administrator creates a draft batch for one restaurant and period, reviews its immutable order lines, approves it, and can mark it paid only with an external payout reference. Marking a batch paid records an external transfer reference; no bank transfer is executed because a payout provider is not configured.

Every COD collection and batch creation posts balanced journal lines. Journal rows are append-only by API contract and protected by database constraints; corrections must be represented as a new event rather than editing history.

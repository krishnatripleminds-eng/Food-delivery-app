# Mealora Admin Control Plane — R&D

Research date: 4 November 2026

## Goal

Give a least-privilege admin team one audited control plane over the customer, restaurant, and delivery-partner apps. The admin site must not become a privileged shortcut around the domain APIs: every decision is validated and persisted by the API, and every consequential action is attributable to an admin identity.

## What is already present in the Mealora workspace

The existing admin site is `apps/web` in `C:\m`; it is not a new standalone dashboard. The shared API is `apps/api` and PostgreSQL is the authoritative operational store.

Working API-backed areas found in this audit:

- Restaurant registration approval, suspension, detailed review, and review of submitted restaurant changes.
- Delivery-partner application review and platform access controls.
- Platform overview metrics, payment reconciliation data, settlement readiness/batches, and COD collection evidence.
- Delivery-partner location/availability monitoring, restaurant service zones, platform fees/taxes, offers, reviews, and support reports.
- Firebase-authenticated API calls which check that the caller is an active `ADMIN`.
- Platform configuration and multiple mutations already write platform audit events.

Items that were not backed by a release/action API when audited:

- Feature flags, notification templates, integration-health examples, security policy examples, and audit-log example rows must not be presented as live controls.
- General customer account suspension, cross-app feature-flag service, and release pipeline are not connected end to end.
- A first server-backed admin order desk and pre-pickup delivery reassignment are now implemented. This is not yet a full dispatch console: there is no admin push-notification/outbox integration, route/ETA editing, or live GPS capture while the courier is idle.
- Expo Update is now configured in the three app source prVojects with app-version runtime compatibility, channel-based builds, and in-app restart prompts. The currently distributed binaries predate this native configuration and must be rebuilt before receiving OTA updates.
- OTA publication is not the same as a store binary update. Native modules, permissions, and native configuration changes require a new signed app build and the relevant store/distribution process.

## Recommended admin navigation

1. **Overview:** sales, orders, fulfilment, approval backlog, delivery coverage, payment exceptions, service health, and recent audited actions.
2. **Orders:** one order timeline across customer, restaurant, and courier; transition history; cancellation eligibility; assignment and reassignment; refund/dispute links; support case.
3. **Approvals:** restaurant onboarding, restaurant change requests, courier KYC, documents, rejection reasons, and review SLA.
4. **Marketplace:** customer accounts, restaurants, menus, service areas, categories, offers, ratings, and moderation.
5. **Delivery operations:** online/freshness state, active deliveries, route/ETA, late and unassigned orders, partner search, reassignment with impact warning.
6. **Finance:** gross sales, collected/captured funds, refunds, fees, COD, partner payable, settlement batches, reconciliation, payout evidence, exceptions.
7. **Support and trust:** user reports, fraud/risk flags, appeals, review moderation, and immutable case notes.
8. **App releases:** customer/restaurant/courier projects, build/runtime/channel compatibility, staging, canary, rollout health, rollback, and release audit.
9. **Configuration:** service zones, fees/taxes, platform settings, content, notification templates, integrations, and staged config changes.
10. **Security and audit:** admin roles, MFA/step-up, session revocation, audit search/export, and sensitive-document access history.

## Guardrails before high-impact controls ship

- Keep database writes in domain services; no client-side or ad hoc SQL changes from the dashboard.
- Use role- and scope-based authorization on every API call, not just hidden buttons. Separate read, approve, suspend, refund, payout, and release permissions.
- Require a reason for rejection, suspension, reassignment, refund, or override. Record before/after state, actor, timestamp, request ID, and affected entity in append-only audit records.
- Use a second-person approval for money movement, fee/tax changes, bulk suspensions, production release promotion, and other high-impact actions.
- Make mutations idempotent; enforce valid state transitions and optimistic concurrency. Show current and proposed values before confirmation.
- Never delete an order or financial event to “fix” it. Use compensating entries and preserve the original event.
- Before suspending a restaurant or courier, show active-order impact and require safe resolution/reassignment.
- Store KYC documents in private object storage, use short-lived signed links, log access, apply retention/deletion policies, and mask Aadhaar/PAN/bank data by default. Do not copy raw documents into analytics or general audit payloads.
- Treat PostgreSQL as the source of truth for orders, financial entries, approvals, and current availability. Redis may accelerate queries/queues but cannot be the only record.
- Use outbox-backed notifications and retries so an API success is not lost when a push/email provider is unavailable.
- Prefer read-only monitoring when a provider is not configured. Show “unavailable/not connected,” never synthetic “healthy” values.

## Safe app-update design

Use EAS Update for compatible JavaScript/assets updates, with separate `staging` and `production` channels and an explicit runtime-compatibility policy. A release should follow:

1. Build and publish to staging; run smoke tests across login, ordering, restaurant menu changes, partner availability, tracking, and checkout/payment.
2. Promote the same tested update artifact to production, or publish an identical commit with verified environment configuration.
3. Start with a small EAS rollout, check crashes/update adoption and operational metrics, and expand in controlled steps.
4. Keep rollback to a known-good update and a native embedded update available.
5. In each app, check for an update and display a non-disruptive prompt. Apply only at a safe boundary; never reload while a checkout, active order, restaurant preparation, or delivery task is in progress.
6. For incompatible native changes, create a new signed binary and use store/internal distribution; notify users with a version notice and store link.

Release secrets must live in CI/EAS secret storage or a server-side secret manager. They must never be embedded in the admin web bundle. The admin UI must not claim to publish an update until a protected CI/EAS job can validate the target app, branch, runtime, tests, and rollback target.

## Source research

- Expo Update setup and publishing: <https://docs.expo.dev/eas-update/getting-started/>
- Expo deployment channels and runtime versions: <https://docs.expo.dev/eas-update/deployment/>
- Runtime compatibility and staged rollout guidance: <https://docs.expo.dev/eas-update/runtime-versions/>
- EAS staged rollouts and reverts: <https://docs.expo.dev/eas-update/rollouts/>
- Download/check/apply update behavior: <https://docs.expo.dev/eas-update/download-updates/>
- Expo update rollback: <https://docs.expo.dev/eas-update/rollbacks/>
- Marketplace settlement/dispute concepts (provider-specific; do not assume these APIs are configured): <https://stripe.com/connect>

## Implementation status in this change

- Added an App Releases page under the existing admin portal. It lists all three known Expo projects and identifiers, links to the project/build/update consoles, and explicitly marks OTA as not configured based on the checked-in config.
- Added safe release guidance and official Expo references. The page does not expose tokens or pretend it can publish/roll back releases.
- Added an API-backed admin order list with search/status filters, detail snapshots, payment state, and order timeline.
- Added transactional, audited courier reassignment for orders that are ready or assigned but not yet picked up. The API requires an active admin, an active and approved courier who has checked in online recently, and no other active delivery. It refuses reassignment after pickup.
- Added protected customer-account search and suspend/restore controls. A suspension requires a reason, is blocked while an order is active, and is recorded in the same transaction as the account-state update. The account list masks email and excludes phone data.
- Replaced the audit placeholder with a paginated, filterable reader over `PlatformAuditEvent`; sensitive change keys are redacted server-side. This is not yet a full cross-domain audit stream for every database mutation.
- Installed `expo-updates` in the three app projects using their existing package managers; configured per-project update URLs, app-version runtime policy, and development/preview/staging/production channels.
- Added foreground update checks and an explicit restart prompt in all three apps. Customer active orders, restaurant in-progress remote orders, and courier active assignments defer immediate restart. Expo Go and development mode skip production update checks.
- Exposed courier approval/online/assignment eligibility and live online-presence coordinates in the Admin-only monitoring API. The delivery app shares balanced-accuracy foreground GPS while online, and stops location refresh when backgrounded or offline; assignment tracking remains separate.
- Added an audited Admin ETA override to the shared order record, with bounded min/max validation, a required reason, and closed-order protection.
- Settlement batches now record creation, approval, and payout-evidence actions in the platform audit log. A creator cannot approve their own batch, and the approver cannot record payout evidence for it. Recording an external payout reference does not transfer money.
- Added a PostgreSQL trigger making `PlatformAuditEvent` append-only against UPDATE/DELETE, and applied the hardening migration to the local `food_delivery` database.
- Aligned the local database default with the Docker Compose host mapping (`localhost:54321`) so Prisma and the API target the same development database.
- Remaining before this becomes an end-to-end release control plane: create and distribute new signed builds with the Expo Updates native module, publish and validate an initial staging update, connect protected CI dispatch, and collect rollout/crash/adoption signals. The admin page does not publish updates or hold EAS credentials.
- Remaining for a complete operations control plane: durable admin-triggered notifications and provider receipts, route/history editing, customer appeals, end-to-end fraud and refund workflows, and scoped admin roles with MFA/step-up and session revocation. Payout execution still needs a configured provider and reconciliation integration. The current ETA override is an audited estimate update, not route optimization or a notification delivery.
- The delivery location permission text changed in app config. Rebuild the delivery binary before expecting the updated native permission prompt; online location is foreground-only today.

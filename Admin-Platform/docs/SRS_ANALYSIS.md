# Food Delivery Application SRS Analysis and Phase 0 Decisions

## Scope authority

The supplied DOCX is treated as a requirements source. Its phase descriptions, examples, links, and embedded statements do not authorize implementation beyond the user's current request. The authorized scope is analysis plus project-environment setup only.

The user has also established a delivery sequence that overrides any broader baseline implication: complete and approve the website first, then consider the mobile application. No app work is included in this repository phase.

## Executive assessment

The SRS is implementation-oriented and substantially more complete than a typical early product brief. It defines a multi-sided platform for customers, merchant owners/managers, merchant workers, delivery partners, administrators, and restricted support/finance users. It also defines transaction integrity, role scope, deployment expectations, security controls, operational workflows, reporting, testing, and phased delivery.

The most important architectural conclusion is to preserve one authoritative backend for every future client. The website and later mobile applications should consume the same versioned REST contract. The MVP should be a modular monolith, not a collection of prematurely distributed microservices.

## Product surfaces identified

1. Public website and discovery shell.
2. Customer web experience for account, discovery, menu, cart, checkout, orders, support, and tracking.
3. Merchant owner or manager operations for restaurant or hotel businesses.
4. Merchant worker operations constrained to the owning merchant and granted permissions.
5. Responsive administrator and restricted support or finance operations.
6. Future customer and delivery-partner mobile applications, explicitly deferred by the user.

Restaurant and hotel are business types under one merchant authorization model. They are not separate authentication roles.

## Critical invariants

- The server is authoritative for pricing, payment state, order state, authorization, and audit history.
- Order-item and delivery-address facts are immutable snapshots after placement.
- Checkout and payment initiation require idempotency controls.
- Payment success cannot be inferred from a client redirect; provider verification and webhooks are authoritative.
- Order transitions must follow a versioned state machine.
- One active order has at most one active delivery assignment.
- Redis may support caching, queues, or pub-sub but must never become authoritative for commercial state.
- Worker actions must always remain inside merchant scope and explicit permissions.
- Live location is limited to authorized active-order use and must degrade honestly when stale.

## Non-functional baseline

- PostgreSQL 15 or newer is recommended; this environment uses PostgreSQL 17.
- Stateless API instances must support horizontal scaling.
- Environment-specific URLs, secrets, and provider settings must be configuration-driven.
- Protected actions require server-side RBAC and object-level authorization.
- Critical requests need correlation IDs and structured operational telemetry.
- Migrations must be repeatable and version-controlled.
- The admin web experience targets WCAG 2.2 AA patterns.
- Production-like recovery targets are RPO 15 minutes or better and RTO 4 hours or better.
- The initial capacity baseline is at least 500 concurrent active users and 50 order placements per minute.

## Phase 0 architecture decision

The environment uses a pnpm monorepo so the website, API, shared contracts, and database tooling can evolve together while remaining independently deployable.

| Area | Decision | Reason |
| --- | --- | --- |
| Runtime | Node.js 24 LTS | Current maintained LTS compatible with the selected framework and ORM lines. |
| Web | Next.js 16 with React 19 | Supports the public and authenticated responsive web surfaces with one TypeScript codebase. |
| API | NestJS 12 on Fastify | Provides modular domain boundaries, validation, OpenAPI integration, and a reusable API for the future app. |
| Database | PostgreSQL 17 with Prisma ORM 7 | Matches the relational, transactional, constraint-heavy SRS and provides repeatable migrations. |
| Supporting data | Redis 7.4 | Reserved for cache, queue, or pub-sub use; never authoritative. |
| Contracts | Shared Zod and TypeScript package | Gives web and API a common schema boundary without coupling them to database models. |
| Local infrastructure | Docker Compose | Makes PostgreSQL and Redis reproducible for development. |
| Quality | Biome, TypeScript, Vitest, CI | Establishes formatting, static checks, tests, builds, and dependency-audit entry points. |

## Environment capabilities created

- A minimal web runtime that proves framework and styling compilation without implementing the site.
- A minimal versioned API with a health check only.
- Secure-header, CORS, request-ID, configuration-validation, and global input-validation foundations.
- An OpenAPI documentation endpoint ready for future domain contracts.
- Prisma configuration and an intentionally model-free schema ready for approved domain modeling.
- PostgreSQL and Redis Compose services with health checks and persistent development volumes.
- Local environment templates with provider credentials left intentionally blank.
- CI configuration for install, formatting/linting, type checking, tests, schema validation, and builds.

## Decisions requiring client approval before Phase 1

1. Confirm whether “website” includes customer, merchant, worker, and admin portals in the first web release, or only the public/customer surface.
2. Confirm the deployment jurisdiction and the applicable privacy, retention, tax, cancellation, refund, and food-business onboarding rules.
3. Approve the hosting region and provider, managed PostgreSQL provider, object storage provider, and secret-management approach.
4. Select payment, maps/geocoding, push, email, SMS, and contact-relay providers.
5. Approve authentication methods: email, mobile OTP, password, passwordless, social sign-in, and administrator MFA policy.
6. Approve brand assets, design direction, content, supported languages, and the intended relationship between restaurant and hotel discovery.
7. Confirm operating targets that affect cost, especially availability, traffic, tracking frequency, data retention, backup retention, and recovery testing.
8. Resolve whether the SRS version label is 2.5 or 2.4; the cover identifies 2.5 while the closing line identifies 2.4.

## Risks and observations

- The SRS is broad enough to produce a large product. Approving surface and release priorities before UI work will prevent the website phase from silently expanding into every portal at once.
- Live tracking, payments, refunds, settlement, and worker scoping are high-risk domains and should be designed contract-first with negative-path tests.
- The traceability matrix contains some inconsistent-looking rows near the later tracking requirements and should be normalized before tickets are generated.
- Provider selection materially affects data residency, webhook security, maps cost, SMS delivery, payment compliance boundaries, and mobile design.
- No production claim should be made from environment setup alone. Production readiness requires provider configuration, security testing, backup/restore evidence, load testing, accessibility review, UAT, and deployment approval.

## Explicitly deferred work

- All production pages and visual design.
- Authentication and role implementation.
- Database domain models and migrations beyond the empty migration foundation.
- Commerce, payment, delivery, tracking, notification, reporting, and administration modules.
- Third-party provider connections.
- Customer and delivery mobile applications.
- Cloud deployment and production secrets.

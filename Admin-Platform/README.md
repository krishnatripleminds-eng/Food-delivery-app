# Food Delivery Platform

This repository contains the Phase 0 development environment for the food-delivery website and a reusable backend API. Product implementation has not started.

## Current phase boundary

Included now:

- requirements analysis and architecture decisions;
- a pnpm monorepo with web, API, contract, and database workspaces;
- local PostgreSQL and Redis infrastructure;
- environment-variable templates and validation;
- an API health endpoint, request IDs, validation, security headers, and OpenAPI discovery;
- linting, type checking, tests, build scripts, and continuous integration.

Not included now:

- visual site design or production page content;
- authentication, role flows, dashboards, catalog, cart, ordering, payments, delivery, tracking, reports, or administration;
- customer or delivery mobile applications;
- production deployment or third-party provider credentials.

See [docs/SRS_ANALYSIS.md](docs/SRS_ANALYSIS.md) for the requirements analysis and approval gates.

## Technology baseline

- Node.js 24 LTS and pnpm 11
- Next.js 16 and React 19 for the web application
- NestJS 12 with Fastify for the versioned REST API
- Prisma ORM 7 with PostgreSQL 17 for migrations and persistence
- Redis 7.4 for future cache, queue, and pub-sub use only
- TypeScript 5.9, Biome, and Vitest for quality checks

## Setup

1. Copy `.env.example` to `.env` and change local values if needed.
2. Start PostgreSQL and Redis with `pnpm infra:up`.
3. Install packages with `pnpm install`.
4. Validate the database tooling with `pnpm db:generate` and `pnpm db:validate`.
5. Start both processes with `pnpm dev`.

Local endpoints:

- Web environment: `http://localhost:3000`
- API health: `http://localhost:4000/api/v1/health`
- API documentation: `http://localhost:4000/docs`

## Verification

Run the full local gate:

```powershell
pnpm verify
```

Validate container configuration without starting containers:

```powershell
pnpm infra:config
```

## Repository structure

```text
apps/
  api/           NestJS REST API shell
  web/           Next.js web environment shell
packages/
  contracts/     Shared API schemas and types
  database/      Prisma schema and migration tooling
docs/
  SRS_ANALYSIS.md
infra/
  README.md
```

## Approval gate

Phase 1 must not begin until the client approves the SRS baseline, the Phase 0 decisions, the web scope, the deployment jurisdiction, the provider shortlist, and the brand/design direction. The mobile application remains deferred until the website is complete and approved.

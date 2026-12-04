# Development environment and integration readiness

Phase 2.8 prepares configuration boundaries only. It does not implement authentication, maps,
payments, notifications, domain APIs, or persistence workflows.

## Services

| Service | Local address | Purpose |
| --- | --- | --- |
| Customer/operations web | `http://localhost:3000` | Next.js frontend |
| API shell | `http://localhost:4000` | NestJS foundation and health endpoint |
| API health | `http://localhost:4000/api/v1/health` | Readiness probe |
| PostgreSQL | Neon `mealora` database | System-of-record persistence |
| Redis | Disabled | Optional cache/queue/pub-sub support |

The API requires `DATABASE_URL` and is configured to use Neon. Redis is optional; set
`REDIS_URL=disabled` when running without a cache service.

## Environment files

- Root `.env.example` documents the complete local variable set.
- `apps/web/.env.example` contains browser-safe `NEXT_PUBLIC_*` values only.
- `apps/api/.env.example` contains server-only values and provider credentials.
- Copy to `.env.local` for the web and `.env` for the API. Populated files are ignored by Git.

The web config module (`apps/web/src/config/public-config.ts`) is the only frontend configuration
surface. It exposes URLs, public Firebase identifiers, a browser Maps key, and feature flags. It
must never contain private keys, database URLs, Redis URLs, service-account credentials, or payment
secrets. API configuration is validated by `apps/api/src/config/environment.ts`; integration
readiness is represented by `apps/api/src/config/integrations.ts` without initializing an SDK.

## Flags and provider readiness

All provider flags default to disabled. Enabling a provider requires the corresponding credentials
in the API environment and a separately approved implementation phase. Firebase client identifiers
and a Google Maps browser key are technically public, but should still be restricted by provider
rules and referrer/origin allowlists. Server keys must remain API/server environment variables.

## Staging and production

Use separate environment stores, databases, Redis instances, provider projects, and allowed CORS
origins for development, staging, and production. Never copy local credentials into a deployed
environment. Rotate credentials through the deployment secret manager, not source control.

## Secret and bundle hygiene

Before a release, inspect `apps/web/.next` and the generated browser chunks for server-only names or
values. A `NEXT_PUBLIC_` value is intentionally eligible for bundling; every other provider secret
must be read only by the API process. Do not log credentials, private keys, authorization headers,
or full connection strings.

## Verification

Run `pnpm check`, `pnpm typecheck`, `pnpm test`, and `pnpm build`. Phase 2.8 readiness does not
claim Firebase, Maps, payments, notifications, or business APIs are implemented.

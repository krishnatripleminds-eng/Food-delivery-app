# Google Maps browser foundation

Phase 3.1A adds a configuration-gated browser SDK loader and Places Autocomplete abstraction in
`apps/web/src/services/maps-service.ts`. The loader remains inert until the browser flag and key
are explicitly configured. Reverse geocoding remains a server-side integration boundary; no map,
tracking, route calculation, or business API is enabled by default.

## Setup checklist

1. Create separate Google Cloud projects and billing controls per environment.
2. Enable only the APIs required by the approved product scope.
3. Restrict the browser key by HTTPS origins and the server key by API/IP policy.
4. Store `NEXT_PUBLIC_GOOGLE_MAPS_BROWSER_KEY` in the web environment and
   `GOOGLE_MAPS_SERVER_KEY` only in the API environment.
5. Add quota, error, and cost monitoring before enabling production traffic.
6. Set `NEXT_PUBLIC_ENABLE_GOOGLE_MAPS=true` only after the restricted browser key is ready.

## Planned API inventory

| Service | Purpose | Client/server | Recommended key | Restriction |
| --- | --- | --- | --- | --- |
| Maps JavaScript API | Future interactive maps | Client | Browser key | Website origins + API allowlist |
| Places / Autocomplete | Future place search | Client | Browser key | Website origins + API allowlist |
| Geocoding | Future address normalization | Server | Server key | Server IP/API allowlist |
| Routes / distance services | Future ETA and routing | Server | Server key | Server IP/API allowlist |

For local development, allow only the local web origin on the browser key. Use separate staging
domains and production domains/keys; do not reuse an unrestricted local credential. Live Maps and
Places behavior cannot be verified without an approved Google Cloud project, billing, key, and
authorized origin.

Keep the Maps flags false until the implementation is approved. The explicit browser geolocation
helper is in `apps/web/src/services/location-service.ts`; it only runs after a user action and
permission grant.

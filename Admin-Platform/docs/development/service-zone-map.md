# Admin Service Zones map

The Admin Service Zones map uses MapLibre GL. When `NEXT_PUBLIC_MAPTILER_API_KEY`
is present, it uses the configured MapTiler streets style. When the key is
absent, it uses the keyless OpenStreetMap raster tiles with visible attribution
so local demonstrations do not require a MapTiler account.

## Demonstration mode

Set `NEXT_PUBLIC_SERVICE_ZONE_DEMO_MODE=true` in the web development
environment and restart the web server. If the authenticated Admin API returns
no persisted zones, the page shows three clearly labelled Bengaluru preview
zones:

- East Bengaluru Demo Zone (8 km)
- Central Bengaluru Demo Zone (6 km)
- Whitefield Demo Zone (7 km)

These are client-only map fixtures. They are never sent to the Admin API and
are not used for checkout, serviceability, delivery assignment, or geographic
eligibility. Demo mode is disabled by default and should remain disabled in
production. API errors are still shown as errors; they do not fall back to
demo data.

## Coordinate persistence

Service-zone create and update requests accept `latitude` and `longitude`.
Omitted update fields are preserved; explicit `null` clears a nullable
coordinate. The API validates latitude (-90 to 90), longitude (-180 to 180),
and radius (1 to 100 km), then returns a normalized `coordinate` object for
the map. Coordinates are authoritative only when returned by the Admin API.

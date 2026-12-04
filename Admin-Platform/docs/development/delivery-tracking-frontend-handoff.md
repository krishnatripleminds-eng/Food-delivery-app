# Delivery tracking frontend handoff

Date: 2026-10-12

This phase connects the existing Partner and Admin workspaces to the delivery
monitoring APIs. The UI uses the existing Operations shell and MapLibre
`RealMap` component; no second navigation or location store was introduced.

## Implemented API capabilities

### Merchant nearby partners

`GET /api/v1/partner/restaurants/:restaurantId/delivery-partners?limit=25`

Requires an authenticated `MERCHANT` identity that owns the restaurant. The
response is an array of records containing:

```json
{
  "deliveryPartnerId": "uuid",
  "displayName": "Courier name or null",
  "distanceKm": 1.24,
  "latitude": 12.9716,
  "longitude": 77.5946,
  "recordedAt": "2026-10-12T10:00:00.000Z",
  "freshness": "LIVE",
  "eligible": false,
  "activeAssignment": {
    "id": "uuid",
    "orderNumber": "FD-...",
    "status": "PICKED_UP"
  }
}
```

The query is bounded to 100 records and uses the restaurant's primary
latitude/longitude. Distance is calculated server-side in kilometres. A
partner is marked eligible only when the latest recorded location is fresh and
there is no active assignment. The current schema has no explicit online,
on-duty, or service-zone field, so `eligible` must not be presented as proof
of consent or availability. A future availability policy needs a dedicated
business decision and persisted field.

Partners without a recorded location are omitted. Stale records are returned
only when a latest location exists and are marked `STALE`; they must not be
shown as live on a map.

### Merchant order tracking

`GET /api/v1/partner/orders/:orderId/delivery-tracking`

Requires an authenticated merchant who owns the restaurant for the order.
The response contains the order status, assignment identity/status, permitted
partner display name, and a location object. Location states are:

- `LIVE`: active assignment and location inside the existing freshness window.
- `STALE`: recorded location outside that window.
- `UNAVAILABLE`: no assignment, no location, or completed/non-active delivery.

Foreign merchant order references return the existing not-found semantics.
Do not expose customer phone/address fields from this endpoint.

### Admin monitoring

`GET /api/v1/admin/delivery/partners?page=1&pageSize=25`

Requires an authenticated `ADMIN` identity. The response is bounded and
paginated:

```json
{
  "page": 1,
  "pageSize": 25,
  "total": 1,
  "records": [
    {
      "deliveryPartnerId": "uuid",
      "displayName": "Courier name or null",
      "accountStatus": "ACTIVE",
      "location": { "freshness": "LIVE", "recordedAt": "..." },
      "activeAssignment": { "id": "uuid", "orderNumber": "FD-...", "status": "OUT_FOR_DELIVERY" }
    }
  ]
}
```

Admin records show the latest known location only. The current model does not
persist a route history, so the UI must not draw historical paths or imply
continuous tracking. Completed assignments return an unavailable location
state even if an old latest-location row remains in storage.

## Existing courier update and polling behavior

Delivery Partners continue using the existing authenticated endpoint:

`POST /api/v1/delivery/assignments/:assignmentId/location`

The server enforces courier ownership, coordinate bounds, timestamp age/future
limits, replay protection, and a ten-second minimum update interval. Reuse the
existing polling approach in the customer/merchant tracking views; do not add
WebSockets or a second location store. Polling should stop when the assignment
is delivered/cancelled and should display the returned freshness state.

## Suggested UI placement

- Merchant order detail: add a “Delivery tracking” panel beside the existing
  order status and call the merchant tracking endpoint using the persisted
  order reference.
- Merchant restaurant operations: add an optional “Nearby partners” panel
  next to assignment operations. Show distance and freshness, but require the
  existing assignment workflow to actually assign a courier.
- Admin delivery workspace: add a paginated table/map split view under the
  Admin operations area. Filters can be client-side only within the bounded
  page; server-side filtering is not implemented yet.

## Implemented UI surfaces

- Partner Locations now includes a nearby delivery-partner list and map with
  polling, freshness badges, coordinate validation, and honest empty/error
  states.
- Partner order detail now includes assigned-courier tracking with the order
  status, assignment state, latest update, and map/unavailable states.
- Admin delivery monitoring is available at `/admin/delivery` with paginated
  records, current-page search, map markers, a selected-partner detail panel,
  and polling.
- All three surfaces use the authenticated Firebase token and the existing
  server-side role/ownership checks.

## Not implemented / policy decisions required

- No online/off-duty availability state exists.
- No service-zone or configurable radius policy exists; the current nearby
  query ranks persisted locations and does not apply an invented business
  radius.
- No location history or retention policy exists.
- No ETA calculation is provided.
- Browser verification completed for the available authenticated Merchant
  session: `/partner/locations` loaded the persisted restaurant and the
  nearby-partner request returned HTTP 200 with the honest empty state because
  no courier location records existed. The same session was denied access to
  `/admin/delivery`, confirming the server-side Admin boundary. No valid Admin
  session or representative courier records were available, so Admin marker
  rendering and an authenticated non-empty map state remain unverified.

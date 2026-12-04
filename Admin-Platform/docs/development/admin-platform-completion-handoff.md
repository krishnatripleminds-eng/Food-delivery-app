# Mealora Admin platform completion handoff

This phase adds persisted, server-authoritative Admin management APIs. All `/api/v1/admin/*` mutations require a Firebase bearer token whose application user has the `ADMIN` role. Public endpoints expose only published/active records.

## Configuration

`GET /api/v1/admin/platform/configuration` returns `{ id, platformName, defaultCurrency, serviceRadiusKm, discoveryEnabled, updatedAt }`.

`PATCH /api/v1/admin/platform/configuration` accepts `{ platformName, defaultCurrency: "INR", serviceRadiusKm: 1..100, discoveryEnabled }`. The saved discovery flag is consumed by public restaurant discovery; historical order/payment currencies are unchanged.

## Content and footer

`GET /api/v1/admin/platform/content`, `POST /api/v1/admin/platform/content`, and `PATCH /api/v1/admin/platform/content/:id` use `{ kind, sectionKey?, title?, label?, body?, destination?, displayOrder?, visible?, published? }`. Destinations must be internal paths or HTTPS URLs. `GET /api/v1/public/platform/content?kind=FOOTER_LINK` returns only visible published content. Nemotron should replace hard-coded footer/banner arrays with this response and provide reorder/publish controls.

## Categories and zones

Existing Admin category endpoints support list/create/update. Service-zone endpoints support list/create/update with `{ name, city, latitude?, longitude?, radiusKm, active? }`; coordinates are validated to latitude -90..90 and longitude -180..180. The API is the source for the Admin map. No polygon or distance eligibility policy is invented; a product decision is still required before using zones to reject checkout addresses.

## Fees & taxes

`GET/POST /api/v1/admin/platform/fees` and `/taxes` persist fixed or basis-point rules with effective dates, applicability, priority, and active state. Active rules are consumed by server-side order pricing. Defaults preserve the prior 2,000-minor-unit platform fee and 5% tax behavior. Historical order snapshots never change. Frontend should combine both endpoints into one canonical Fees & Taxes screen.

## Finance reporting

`GET /api/v1/admin/finance/trends?from=&to=` returns daily buckets containing `gmvMinor`, `recordedPlatformFeeMinor`, COD count/value, and payment-status totals. GMV, recorded fees, and COD value must remain visibly distinct; COD is not collected cash and net merchant payable remains unavailable.

## Offers and customer banners

Admin offers now support `published`, `displayPriority`, `bannerText`, and `couponCode` in addition to existing title, dates, discount, and active fields. `GET /api/v1/public/platform/offers` returns only active, published, currently valid offers. Frontend must not show draft/expired offers. A discount may only be advertised when its coupon code is supported by checkout's authoritative pricing rules.

## Restaurant suspension/reactivation

`PATCH /api/v1/admin/restaurants/:restaurantId/approval` accepts `SUSPENDED` for an approved restaurant and `APPROVED` for an under-review or suspended restaurant. Suspension unpublishes and pauses the restaurant. Reactivation restores approval only; it does not silently reopen or republish the restaurant. Existing partner/platform audit events record both transitions.

## Audit and remaining policy decisions

Configuration, content, category, zone, fee, tax, and offer mutations write `PlatformAuditEvent` records. PaymentAuditEvent remains a payment state audit trail, not an accounting ledger. Zone-based address eligibility, legal tax jurisdiction, and full promotion eligibility/redemption policy require product decisions before further automation.

## Frontend work for Nemotron

Implement live loading/error/empty states for the above endpoints; replace static Admin tables; add edit/create/deactivate controls; use the zone coordinates in the existing map; render finance trends as charts; wire published offers/content into customer banners/footer; add suspend/reactivate actions with confirmation and state-aware labels; and preserve the existing dark Mealora design system. Do not calculate money in the browser.

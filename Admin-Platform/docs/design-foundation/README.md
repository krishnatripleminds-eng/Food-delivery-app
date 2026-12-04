# Food Delivery Design Foundation

The `/ui-foundation` route is an isolated, development-only showcase for the approved Option B foundation. It does not replace or import into the frozen customer routes.

## Verified ThreeUI inputs

These assets were retrieved from the approved ThreeUI source package and hash-verified:

| Asset | SHA-256 | Use |
| --- | --- | --- |
| `LandingPages.tsx` | `4d379461ad00eb4de7900df312878035383de7e1ed4e13283b8143a2eea9d30a` | layout, scene/frame composition, responsive behavior study |
| `LandingPageFrame.tsx` | `61de2cc50888aac4ac5557420b07fa47ed3543bb57c1e0055fafdefa53dbaa78` | frame, surface, and interaction study |
| `threeui.css` | `efe4447139f1358dd8e9be68edf6fa46cbefbd1de423a4d6c439ca61d2c8eccf` | typography, grid, border, and motion study |

The registered `sublevel-studio.html` hash (`91db5c1bb779687990b01f226a02d7fe7cf7954a40ba8053c4d6b7abf82232e3`) remains unverified. It was not recreated, copied, or represented as canonical source. The showcase is an original food-delivery adaptation.

## Foundation grammar

- Editorial display type paired with compact monospace metadata.
- Monochrome paper/ink surfaces with a restrained terracotta and green status accent.
- Precise one-pixel rules, modular cells, controlled asymmetry, and clear status labels.
- Real food photography through the existing centralized `demoImages` and `RemoteImage` fallback.
- Short, meaningful hover and interaction transitions with a reduced-motion media mode.
- Mobile rails become touch-scrollable cells; desktop uses a structured grid.

## Showcase coverage

The showcase demonstrates merchant, food, offer, and order-status cells; location/search/diet controls; status labels; food photography; a delivery progress state; keyboard-visible native controls; responsive breakpoints; and reduced-motion behavior.

No Three.js/WebGL was added. The verified source supports the visual grammar, but a shader would not improve this content-first product showcase enough to justify its performance cost. There is therefore no WebGL fallback requirement for this route.

## Scope boundary

The following customer routes remain untouched and continue to be the product baseline:

`/`, `/login`, `/signup`, `/verify`, `/forgot-password`, `/reset-password`, `/complete-profile`, `/discover`, `/restaurants/[merchantId]`, `/cart`, `/checkout`, `/order-confirmation`, `/orders`, `/orders/[orderId]`, `/orders/[orderId]/tracking`.

The foundation is ready for review before any future Admin surfaces adopt these primitives.

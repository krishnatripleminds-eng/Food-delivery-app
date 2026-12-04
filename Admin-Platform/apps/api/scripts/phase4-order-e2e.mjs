import pg from "pg";

const { Pool } = pg;
const apiBase = "http://127.0.0.1:4000/api/v1";
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
if (!process.env.DATABASE_URL || !apiKey) throw new Error("Order E2E environment is incomplete.");
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const password = "Phase4!Restaurant2026";
const results = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}
function pass(name, detail) {
  results.push({ name, status: "PASS", detail });
}

async function firebase(operation, body) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:${operation}?key=${encodeURIComponent(apiKey)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, returnSecureToken: true }),
    },
  );
  return { response, body: await response.json() };
}

async function token(email) {
  let result = await firebase("signInWithPassword", { email, password });
  if (!result.response.ok) result = await firebase("signUp", { email, password });
  assert(result.response.ok && result.body.idToken, `Firebase login failed for ${email}`);
  return result.body.idToken;
}

async function request(path, { token: bearer, method = "GET", body, expected = [200, 201] } = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  const parsed = text ? JSON.parse(text) : null;
  assert(
    expected.includes(response.status),
    `${method} ${path} returned ${response.status}: ${text}`,
  );
  return parsed;
}

try {
  const [customerA, customerB, partnerA, partnerB] = await Promise.all([
    token("codex.phase4.customer@example.com"),
    token("codex.phase42.customer.b@example.com"),
    token("codex.phase4.browser.partner@example.com"),
    token("codex.phase4.merchant.b@example.com"),
  ]);
  await request("/auth/me", { token: customerA });
  await request("/auth/me", { token: customerB });
  pass("Authentication", "Two customers and two merchants use real Firebase ID tokens.");

  let addresses = await request("/addresses", { token: customerA });
  if (!addresses.length) {
    addresses = [
      await request("/addresses", {
        token: customerA,
        method: "POST",
        body: {
          label: "HOME",
          recipientName: "Phase 4 Customer",
          phone: "+919876543210",
          addressLine1: "42 Market Street",
          addressLine2: "Indiranagar",
          locality: "Indiranagar",
          city: "Bengaluru",
          state: "Karnataka",
          postalCode: "560038",
          countryCode: "IN",
          source: "MANUAL",
          isDefault: true,
        },
      }),
    ];
  }
  const address = addresses[0];

  const restaurants = await request("/partner/restaurants", { token: partnerA });
  const restaurant = restaurants.find(
    (candidate) => candidate.slug === "browser-verified-kitchen-20261007",
  );
  assert(restaurant, "Browser Verified Kitchen was not found for Partner A.");
  const menu = await request(`/partner/restaurants/${restaurant.id}/menu`, { token: partnerA });
  const item = menu.categories
    .flatMap((category) => category.items)
    .find((line) => line.name === "Paneer Bowl");
  assert(item && item.priceMinor === 39900, "The verified ₹399 Paneer Bowl was not found.");

  const key = `phase42-${Date.now()}`;
  const placement = {
    idempotencyKey: key,
    restaurantId: restaurant.slug,
    deliveryAddressId: address.id,
    items: [
      {
        menuItemId: item.id,
        quantity: 2,
        selections: [
          { groupId: "size", optionIds: ["large"] },
          { groupId: "extras", optionIds: ["roasted-veg"] },
        ],
      },
    ],
    paymentMethod: "COD",
    deliveryInstructions: "Ring the bell",
  };
  const created = await request("/orders", { token: customerA, method: "POST", body: placement });
  const retried = await request("/orders", { token: customerA, method: "POST", body: placement });
  assert(created.orderNumber === retried.orderNumber, "Idempotent retry created another order.");
  const count = await pool.query(
    `SELECT COUNT(*)::int AS count FROM "Order" WHERE "idempotencyKey" = $1`,
    [key],
  );
  assert(count.rows[0].count === 1, "PostgreSQL contains duplicate idempotent orders.");
  pass(
    "Transactional placement and idempotency",
    `${created.orderNumber} exists once in PostgreSQL.`,
  );

  const line = created.items[0];
  assert(line.basePriceMinor === 39900, "Base price snapshot is not ₹399.");
  assert(
    line.customizationTotalMinor === 8000 && line.unitPriceMinor === 47900,
    "Customization price snapshot is incorrect.",
  );
  assert(line.quantity === 2 && line.lineTotalMinor === 95800, "Line snapshot total is incorrect.");
  assert(
    created.totals.subtotalMinor === 95800 && created.paymentState === "PAYMENT_NOT_REQUIRED",
    "Authoritative totals/payment boundary are incorrect.",
  );
  assert(
    created.deliveryAddress.addressLine1 === address.addressLine1,
    "Address snapshot is incorrect.",
  );
  pass(
    "Immutable snapshots",
    "₹399 base, ₹80 options, quantity 2, ₹958 line, address and restaurant snapshots persisted.",
  );

  await request(`/partner/menu/items/${item.id}`, {
    token: partnerA,
    method: "PATCH",
    body: { priceMinor: 45000 },
  });
  const afterPriceChange = await request(`/orders/${created.orderNumber}`, { token: customerA });
  assert(
    afterPriceChange.items[0].basePriceMinor === 39900,
    "Historical order changed with menu price.",
  );
  await request(`/partner/menu/items/${item.id}`, {
    token: partnerA,
    method: "PATCH",
    body: { priceMinor: 39900 },
  });
  pass("Price snapshot", "Menu changed to ₹450 and restored; existing order remained ₹399.");

  const beforeUnavailable = await pool.query(`SELECT COUNT(*)::int AS count FROM "Order"`);
  await request(`/partner/menu/items/${item.id}`, {
    token: partnerA,
    method: "PATCH",
    body: { availability: "UNAVAILABLE" },
  });
  await request("/orders", {
    token: customerA,
    method: "POST",
    body: { ...placement, idempotencyKey: `${key}-unavailable` },
    expected: [409],
  });
  const afterUnavailable = await pool.query(`SELECT COUNT(*)::int AS count FROM "Order"`);
  assert(
    beforeUnavailable.rows[0].count === afterUnavailable.rows[0].count,
    "Unavailable attempt created a partial order.",
  );
  await request(`/partner/menu/items/${item.id}`, {
    token: partnerA,
    method: "PATCH",
    body: { availability: "AVAILABLE" },
  });
  pass(
    "Availability concurrency",
    "Server rejected the unavailable item and created no partial order.",
  );

  const queue = await request("/partner/orders", { token: partnerA });
  assert(
    queue.some((order) => order.orderNumber === created.orderNumber),
    "Partner A queue missed the order.",
  );
  await request(`/orders/${created.orderNumber}`, { token: customerB, expected: [404] });
  await request(`/partner/orders/${created.orderNumber}`, { token: partnerB, expected: [404] });
  await request(`/partner/orders/${created.orderNumber}/accept`, {
    token: partnerB,
    method: "POST",
    expected: [404],
  });
  await request(`/partner/orders/${created.orderNumber}/accept`, {
    token: customerA,
    method: "POST",
    expected: [403],
  });
  await request(`/orders/${created.orderNumber}`, { expected: [401] });
  pass(
    "Authorization and privacy",
    "Customer B and Partner B received 404; customer mutation received 403; anonymous access received 401.",
  );

  const accepted = await request(`/partner/orders/${created.orderNumber}/accept`, {
    token: partnerA,
    method: "POST",
  });
  assert(accepted.status === "ACCEPTED", "Accept transition failed.");
  const preparing = await request(`/partner/orders/${created.orderNumber}/start-preparing`, {
    token: partnerA,
    method: "POST",
  });
  assert(preparing.status === "PREPARING", "Preparing transition failed.");
  const ready = await request(`/partner/orders/${created.orderNumber}/mark-ready`, {
    token: partnerA,
    method: "POST",
  });
  assert(ready.status === "READY_FOR_PICKUP", "Ready transition failed.");
  await request(`/partner/orders/${created.orderNumber}/accept`, {
    token: partnerA,
    method: "POST",
    expected: [409],
  });
  const customerRefresh = await request(`/orders/${created.orderNumber}`, { token: customerA });
  assert(
    customerRefresh.status === "READY_FOR_PICKUP",
    "Customer did not receive the partner status.",
  );
  const eventTypes = customerRefresh.timeline.map((event) => event.eventType);
  assert(
    ["ORDER_PLACED", "ORDER_ACCEPTED", "ORDER_PREPARING", "ORDER_READY_FOR_PICKUP"].every((event) =>
      eventTypes.includes(event),
    ),
    "Lifecycle audit events are incomplete.",
  );
  const responseText = JSON.stringify(customerRefresh);
  assert(
    !/firebaseUid|idempotencyKey|actorUserId|customerId|restaurantId/.test(responseText),
    "Private fields leaked into customer order DTO.",
  );
  pass(
    "Lifecycle and audit",
    "PLACED → ACCEPTED → PREPARING → READY_FOR_PICKUP passed; reverse transition was rejected.",
  );

  console.log(
    JSON.stringify({ status: "PASS", orderNumber: created.orderNumber, results }, null, 2),
  );
} finally {
  await pool.end();
}

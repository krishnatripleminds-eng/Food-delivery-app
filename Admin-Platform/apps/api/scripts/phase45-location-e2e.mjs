import pg from "pg";

const { Pool } = pg;
const apiBase = "http://127.0.0.1:4000/api/v1";
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
if (!process.env.DATABASE_URL || !apiKey)
  throw new Error("Phase 4.5 E2E environment is incomplete.");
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
function key(prefix) {
  return `phase45-${prefix}-${Date.now()}-${crypto.randomUUID()}`;
}
function position(overrides = {}) {
  return {
    requestId: crypto.randomUUID(),
    latitude: 12.9716,
    longitude: 77.5946,
    accuracy: 11,
    heading: 180,
    speed: 4,
    recordedAt: new Date().toISOString(),
    ...overrides,
  };
}

try {
  const identities = {
    customer: "codex.phase4.customer@example.com",
    customerB: "codex.phase42.customer.b@example.com",
    partner: "codex.phase4.browser.partner@example.com",
    partnerB: "codex.phase45.partner.b@example.com",
    deliveryA: "codex.phase45.delivery.a@example.com",
    deliveryB: "codex.phase45.delivery.b@example.com",
  };
  const [customer, customerB, partner, partnerB, deliveryA, deliveryB] = await Promise.all(
    Object.values(identities).map(token),
  );
  await Promise.all(
    [customer, customerB, partnerB, deliveryA, deliveryB].map((bearer) =>
      request("/auth/me", { token: bearer }),
    ),
  );
  await pool.query(
    `UPDATE "User" SET "role" = CASE
       WHEN "email" = ANY($1::text[]) THEN 'DELIVERY_PARTNER'::"UserRole"
       WHEN "email" = $2 THEN 'MERCHANT'::"UserRole"
       ELSE "role" END, "updatedAt" = NOW()
     WHERE "email" = ANY($3::text[])`,
    [
      [identities.deliveryA, identities.deliveryB],
      identities.partnerB,
      [identities.deliveryA, identities.deliveryB, identities.partnerB],
    ],
  );

  const priorActive = await request("/delivery/assignments/active", { token: deliveryA });
  if (priorActive) {
    if (priorActive.status === "ASSIGNED") {
      await request(`/delivery/assignments/${priorActive.id}/confirm-pickup`, {
        token: deliveryA,
        method: "POST",
        body: { idempotencyKey: key("cleanup-pickup") },
      });
    }
    if (priorActive.status === "ASSIGNED" || priorActive.status === "PICKED_UP") {
      await request(`/delivery/assignments/${priorActive.id}/start-delivery`, {
        token: deliveryA,
        method: "POST",
        body: { idempotencyKey: key("cleanup-start") },
      });
    }
    await request(`/delivery/assignments/${priorActive.id}/complete`, {
      token: deliveryA,
      method: "POST",
      body: { idempotencyKey: key("cleanup-complete") },
    });
  }

  const setup = await pool.query(
    `SELECT r."id" AS "restaurantId", mi."id" AS "menuItemId", a."id" AS "addressId"
     FROM "User" partner_user
     JOIN "Merchant" m ON m."userId" = partner_user."id"
     JOIN "Restaurant" r ON r."merchantId" = m."id"
     JOIN "Menu" menu ON menu."restaurantId" = r."id"
     JOIN "MenuCategory" category ON category."menuId" = menu."id" AND category."publicationStatus" = 'PUBLISHED'
     JOIN "MenuItem" mi ON mi."categoryId" = category."id" AND mi."publicationStatus" = 'PUBLISHED' AND mi."availability" = 'AVAILABLE'
     JOIN "User" customer_user ON customer_user."email" = $2
     JOIN "DeliveryAddress" a ON a."userId" = customer_user."id"
     WHERE partner_user."email" = $1 AND r."approvalStatus" = 'APPROVED'
       AND r."publicationStatus" = 'PUBLISHED' AND r."operationalStatus" = 'OPEN'
     ORDER BY a."isDefault" DESC, mi."createdAt" LIMIT 1`,
    [identities.partner, identities.customer],
  );
  const fixture = setup.rows[0];
  assert(fixture, "No verified restaurant/menu/address fixture is available.");

  const order = await request("/orders", {
    token: customer,
    method: "POST",
    body: {
      idempotencyKey: key("order"),
      restaurantId: fixture.restaurantId,
      deliveryAddressId: fixture.addressId,
      items: [{ menuItemId: fixture.menuItemId, quantity: 1, selections: [] }],
      deliveryInstructions: "Phase 4.5 location verification",
      paymentMethod: "COD",
    },
  });
  assert(order.paymentState === "COD", "COD payment behavior regressed.");
  await request(`/partner/orders/${order.orderNumber}/accept`, { token: partner, method: "POST" });
  await request(`/partner/orders/${order.orderNumber}/start-preparing`, {
    token: partner,
    method: "POST",
  });
  await request(`/partner/orders/${order.orderNumber}/mark-ready`, {
    token: partner,
    method: "POST",
  });
  const available = await request("/delivery/requests", { token: deliveryA });
  const assignment = available.find((candidate) => candidate.orderNumber === order.orderNumber);
  assert(assignment, "Created order did not enter the delivery queue.");

  await request(`/orders/${order.orderNumber}/delivery-location`, { expected: [401] });
  await request(`/delivery/assignments/${assignment.id}/location`, {
    method: "POST",
    body: position(),
    expected: [401],
  });
  await request(`/orders/${order.orderNumber}/delivery-location`, {
    token: customerB,
    expected: [404],
  });
  await request(`/delivery/assignments/${assignment.id}/location`, {
    token: customer,
    method: "POST",
    body: position(),
    expected: [403],
  });
  await request(`/partner/orders/${order.orderNumber}/delivery-location`, {
    token: partnerB,
    expected: [404],
  });
  await request(`/delivery/assignments/${assignment.id}/location`, {
    token: deliveryA,
    method: "POST",
    body: position(),
    expected: [404],
  });
  pass(
    "Pre-assignment security",
    "Anonymous, customer, foreign customer/merchant, and unassigned updates were rejected.",
  );

  await request(`/delivery/assignments/${assignment.id}/accept`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: key("accept") },
  });
  await request(`/delivery/assignments/${assignment.id}/location`, {
    token: deliveryB,
    expected: [404],
  });
  await request(`/delivery/assignments/${assignment.id}/location`, {
    token: deliveryB,
    method: "POST",
    body: position(),
    expected: [404],
  });
  await request(`/delivery/assignments/${assignment.id}/location`, {
    token: deliveryA,
    method: "POST",
    body: position(),
    expected: [409],
  });
  pass(
    "Assignment ownership",
    "Foreign courier access failed and ASSIGNED was ineligible for tracking.",
  );

  await request(`/delivery/assignments/${assignment.id}/confirm-pickup`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: key("pickup") },
  });
  for (const invalid of [
    position({ latitude: 91 }),
    position({ longitude: -181 }),
    position({ recordedAt: "not-a-date" }),
  ]) {
    await request(`/delivery/assignments/${assignment.id}/location`, {
      token: deliveryA,
      method: "POST",
      body: invalid,
      expected: [400],
    });
  }
  pass("Input validation", "Malformed latitude, longitude, and timestamp were rejected.");

  const update = position();
  const first = await request(`/delivery/assignments/${assignment.id}/location`, {
    token: deliveryA,
    method: "POST",
    body: update,
  });
  const replay = await request(`/delivery/assignments/${assignment.id}/location`, {
    token: deliveryA,
    method: "POST",
    body: update,
  });
  assert(
    first.freshness === "LIVE" && replay.recordedAt === first.recordedAt,
    "Replay was not idempotent.",
  );
  await request(`/delivery/assignments/${assignment.id}/location`, {
    token: deliveryA,
    method: "POST",
    body: position({ latitude: 12.972 }),
    expected: [429],
  });
  const [customerLocation, partnerLocation] = await Promise.all([
    request(`/orders/${order.orderNumber}/delivery-location`, { token: customer }),
    request(`/partner/orders/${order.orderNumber}/delivery-location`, { token: partner }),
  ]);
  for (const dto of [customerLocation, partnerLocation]) {
    assert(
      dto.freshness === "LIVE" && dto.latitude === update.latitude,
      "Authorized location read failed.",
    );
    assert(
      !dto.assignmentId && !dto.deliveryPartnerId && !dto.requestId,
      "Location DTO leaked private fields.",
    );
  }
  const stored = await pool.query(
    `SELECT COUNT(*)::int AS count FROM "DeliveryLocation" WHERE "assignmentId" = $1`,
    [assignment.id],
  );
  assert(stored.rows[0].count === 1, "Location replay created duplicate persistence.");
  pass(
    "Persistence and abuse control",
    "One authoritative row, idempotent replay, 10-second throttle, and privacy-safe DTO passed.",
  );

  await pool.query(
    `UPDATE "DeliveryLocation" SET "recordedAt" = NOW() - INTERVAL '2 minutes' WHERE "assignmentId" = $1`,
    [assignment.id],
  );
  const stale = await request(`/orders/${order.orderNumber}/delivery-location`, {
    token: customer,
  });
  assert(stale.freshness === "STALE", "Old location was not marked stale.");
  pass("Freshness", "A two-minute-old coordinate is returned as STALE, never LIVE.");

  await request(`/delivery/assignments/${assignment.id}/start-delivery`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: key("start") },
  });
  await request(`/delivery/assignments/${assignment.id}/complete`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: key("complete") },
  });
  await request(`/delivery/assignments/${assignment.id}/location`, {
    token: deliveryA,
    method: "POST",
    body: position(),
    expected: [409],
  });
  const terminal = await request(`/orders/${order.orderNumber}/delivery-location`, {
    token: customer,
  });
  assert(
    terminal.freshness === "UNAVAILABLE" && !terminal.latitude,
    "Terminal location remained exposed.",
  );
  const delivered = await request(`/orders/${order.orderNumber}`, { token: customer });
  assert(
    delivered.status === "DELIVERED" && delivered.paymentState === "COD",
    "Lifecycle regressed.",
  );
  pass(
    "Terminal privacy",
    "Post-delivery updates were rejected and the customer DTO stopped exposing coordinates.",
  );

  console.log(JSON.stringify({ status: "PASS", orderNumber: order.orderNumber, results }, null, 2));
} finally {
  await pool.end();
}

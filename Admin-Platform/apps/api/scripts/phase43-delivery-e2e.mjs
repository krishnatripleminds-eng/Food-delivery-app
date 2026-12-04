import pg from "pg";

const { Pool } = pg;
const apiBase = "http://127.0.0.1:4000/api/v1";
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
if (!process.env.DATABASE_URL || !apiKey)
  throw new Error("Delivery E2E environment is incomplete.");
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
function key(action) {
  return `phase43-${action}-${Date.now()}-${crypto.randomUUID()}`;
}

try {
  const customer = await token("codex.phase4.customer@example.com");
  const partner = await token("codex.phase4.browser.partner@example.com");
  const deliveryAEmail = "codex.phase43.delivery.a@example.com";
  const deliveryBEmail = "codex.phase43.delivery.b@example.com";
  const [deliveryA, deliveryB] = await Promise.all([token(deliveryAEmail), token(deliveryBEmail)]);
  await Promise.all([
    request("/auth/me", { token: deliveryA }),
    request("/auth/me", { token: deliveryB }),
  ]);
  await pool.query(
    `UPDATE "User" SET "role" = 'DELIVERY_PARTNER', "updatedAt" = NOW() WHERE "email" = ANY($1::text[])`,
    [[deliveryAEmail, deliveryBEmail]],
  );
  pass(
    "Delivery identities",
    "Two Firebase identities provisioned as server-side DELIVERY_PARTNER roles.",
  );

  await request("/delivery/requests", { expected: [401] });
  await request("/delivery/requests", { token: customer, expected: [403] });
  const requestsA = await request("/delivery/requests", { token: deliveryA });
  const target = requestsA.find((assignment) => assignment.orderNumber === "FD-20261007-877B39");
  assert(target, "The browser-created READY_FOR_PICKUP order was not available for delivery.");
  assert(
    !target.dropoff.phone && !target.dropoff.addressLine1,
    "Available request leaked customer delivery details.",
  );
  pass(
    "Request privacy",
    "Anonymous/customer access denied; pre-acceptance DTO omits precise customer details.",
  );

  await request(`/delivery/assignments/${target.id}/reject`, {
    token: deliveryB,
    method: "POST",
    body: { idempotencyKey: key("reject") },
  });
  const requestsB = await request("/delivery/requests", { token: deliveryB });
  assert(
    !requestsB.some((assignment) => assignment.id === target.id),
    "Rejected request remained visible to Delivery Partner B.",
  );
  assert(
    (await request("/delivery/requests", { token: deliveryA })).some(
      (assignment) => assignment.id === target.id,
    ),
    "Partner B rejection removed the shared request for Partner A.",
  );
  pass(
    "Partner-scoped rejection",
    "A rejection hides only that partner's request and leaves it available to others.",
  );

  const acceptKey = key("accept");
  const accepted = await request(`/delivery/assignments/${target.id}/accept`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: acceptKey },
  });
  const acceptRetry = await request(`/delivery/assignments/${target.id}/accept`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: acceptKey },
  });
  assert(
    accepted.status === "ASSIGNED" && acceptRetry.id === accepted.id,
    "Accept was not idempotent.",
  );
  assert(
    accepted.dropoff.phone && accepted.dropoff.addressLine1,
    "Assigned partner did not receive fulfillment details.",
  );
  await request(`/delivery/assignments/${target.id}`, { token: deliveryB, expected: [404] });
  pass(
    "Atomic assignment",
    "Accept is idempotent, reveals fulfillment data only to the assignee, and blocks cross-partner reads.",
  );

  const another = (await request("/delivery/requests", { token: deliveryA }))[0];
  if (another) {
    await request(`/delivery/assignments/${another.id}/accept`, {
      token: deliveryA,
      method: "POST",
      body: { idempotencyKey: key("second-active") },
      expected: [409],
    });
    pass(
      "One active assignment",
      "Database partial unique index rejected a second active delivery.",
    );
  }

  await request(`/delivery/assignments/${target.id}/complete`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: key("invalid-complete") },
    expected: [409],
  });
  const pickupKey = key("pickup");
  await request(`/delivery/assignments/${target.id}/confirm-pickup`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: pickupKey },
  });
  const pickupRetry = await request(`/delivery/assignments/${target.id}/confirm-pickup`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: pickupKey },
  });
  assert(pickupRetry.status === "PICKED_UP", "Pickup retry changed state incorrectly.");
  await request(`/delivery/assignments/${target.id}/start-delivery`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: key("out-for-delivery") },
  });
  const completed = await request(`/delivery/assignments/${target.id}/complete`, {
    token: deliveryA,
    method: "POST",
    body: { idempotencyKey: key("delivered") },
  });
  assert(completed.status === "DELIVERED", "Delivery did not complete.");
  pass(
    "Delivery state machine",
    "Invalid skip rejected; ASSIGNED → PICKED_UP → OUT_FOR_DELIVERY → DELIVERED persisted.",
  );

  const [customerOrder, partnerOrder, history] = await Promise.all([
    request("/orders/FD-20261007-877B39", { token: customer }),
    request("/partner/orders/FD-20261007-877B39", { token: partner }),
    request("/delivery/assignments/history", { token: deliveryA }),
  ]);
  assert(
    customerOrder.status === "DELIVERED" && partnerOrder.status === "DELIVERED",
    "Order aggregate did not receive delivery state.",
  );
  assert(
    history.some((assignment) => assignment.id === target.id),
    "Completed delivery was missing from partner history.",
  );
  const eventCount = await pool.query(
    `SELECT COUNT(*)::int AS count FROM "DeliveryAssignmentEvent" WHERE "assignmentId" = $1`,
    [target.id],
  );
  assert(eventCount.rows[0].count >= 5, "Delivery audit trail is incomplete.");
  pass(
    "Cross-product status",
    "Customer, restaurant, and delivery history all read DELIVERED with an auditable event trail.",
  );

  console.log(JSON.stringify({ status: "PASS", results }, null, 2));
} finally {
  await pool.end();
}

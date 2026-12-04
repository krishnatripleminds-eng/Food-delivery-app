import { createHmac, randomUUID } from "node:crypto";
import pg from "pg";

const { Pool } = pg;
const apiBase = "http://127.0.0.1:4000/api/v1";
const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const webhookSecret = process.env.PAYMENT_PROVIDER_SECRET_KEY;
if (!process.env.DATABASE_URL || !apiKey || !webhookSecret) {
  throw new Error("Phase 4.4 E2E environment is incomplete.");
}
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
async function request(
  path,
  { token: bearer, method = "GET", body, headers = {}, expected = [200, 201] } = {},
) {
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...headers,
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
function unique(prefix) {
  return `phase44-${prefix}-${Date.now()}-${randomUUID()}`;
}
function signature(body) {
  return createHmac("sha256", webhookSecret).update(JSON.stringify(body)).digest("hex");
}

try {
  const customerEmail = "codex.phase4.customer@example.com";
  const customerBEmail = "codex.phase42.customer.b@example.com";
  const partnerEmail = "codex.phase4.browser.partner@example.com";
  const deliveryEmail = "codex.phase44.delivery@example.com";
  const [customer, customerB, partner, delivery] = await Promise.all([
    token(customerEmail),
    token(customerBEmail),
    token(partnerEmail),
    token(deliveryEmail),
  ]);
  await Promise.all([
    request("/auth/me", { token: customer }),
    request("/auth/me", { token: customerB }),
    request("/auth/me", { token: delivery }),
  ]);
  await pool.query(
    `UPDATE "User" SET "role" = 'DELIVERY_PARTNER', "updatedAt" = NOW() WHERE "email" = $1`,
    [deliveryEmail],
  );

  const configuration = await request("/payments/methods");
  assert(
    configuration.provider === "LOCAL_TEST" && configuration.onlinePaymentsAvailable === true,
    "The local signed payment adapter is not active.",
  );
  pass(
    "Provider boundary",
    "Server advertises the configured LOCAL_TEST adapter without claiming a real financial provider.",
  );

  let addresses = await request("/addresses", { token: customer });
  if (!addresses.length) {
    addresses = [
      await request("/addresses", {
        token: customer,
        method: "POST",
        body: {
          label: "HOME",
          recipientName: "Phase 4 Customer",
          phone: "+919876543210",
          addressLine1: "42 Market Street",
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
  const restaurant = (await request("/partner/restaurants", { token: partner })).find(
    (candidate) => candidate.slug === "browser-verified-kitchen-20261007",
  );
  assert(restaurant, "The verified restaurant was not found.");
  const menu = await request(`/partner/restaurants/${restaurant.id}/menu`, { token: partner });
  const item = menu.categories
    .flatMap((category) => category.items)
    .find((candidate) => candidate.name === "Paneer Bowl");
  assert(item?.priceMinor === 39900, "The verified Paneer Bowl was not found at ₹399.");
  const placement = {
    restaurantId: restaurant.slug,
    deliveryAddressId: addresses[0].id,
    items: [
      {
        menuItemId: item.id,
        quantity: 1,
        selections: [
          { groupId: "size", optionIds: ["large"] },
          { groupId: "extras", optionIds: ["roasted-veg"] },
        ],
      },
    ],
    paymentMethod: "UPI",
    deliveryInstructions: "Phase 4.4 signed payment test",
  };
  const order = await request("/orders", {
    token: customer,
    method: "POST",
    body: { ...placement, idempotencyKey: unique("order") },
  });
  assert(order.paymentState === "PAYMENT_PENDING", "Online order did not start pending.");
  const amountMinor = order.totals.finalTotalMinor;

  const basePayment = {
    paymentMethod: "UPI",
    amountMinor,
    currency: "INR",
  };
  await request(`/payments/orders/${order.orderNumber}/initiate`, {
    method: "POST",
    body: { ...basePayment, idempotencyKey: unique("anonymous") },
    expected: [401],
  });
  await request(`/payments/orders/${order.orderNumber}/initiate`, {
    token: customerB,
    method: "POST",
    body: { ...basePayment, idempotencyKey: unique("other-customer") },
    expected: [404],
  });
  for (const unauthorizedToken of [partner, delivery]) {
    await request(`/payments/orders/${order.orderNumber}/initiate`, {
      token: unauthorizedToken,
      method: "POST",
      body: { ...basePayment, idempotencyKey: unique("wrong-role") },
      expected: [403],
    });
  }
  pass(
    "Payment authorization",
    "Anonymous, another customer, restaurant partner, and delivery partner access were denied.",
  );

  await request(`/payments/orders/${order.orderNumber}/initiate`, {
    token: customer,
    method: "POST",
    body: { ...basePayment, amountMinor: amountMinor + 1, idempotencyKey: unique("amount") },
    expected: [400],
  });
  await request(`/payments/orders/${order.orderNumber}/initiate`, {
    token: customer,
    method: "POST",
    body: { ...basePayment, currency: "USD", idempotencyKey: unique("currency") },
    expected: [400],
  });
  await request(`/payments/orders/${order.orderNumber}/initiate`, {
    token: customer,
    method: "POST",
    body: { ...basePayment, paymentMethod: "CARD", idempotencyKey: unique("method") },
    expected: [400],
  });
  pass(
    "Server-authoritative initiation",
    "Tampered amount, currency, and order payment method were rejected before provider initiation.",
  );

  const idempotencyKey = unique("payment");
  const payment = await request(`/payments/orders/${order.orderNumber}/initiate`, {
    token: customer,
    method: "POST",
    body: { ...basePayment, idempotencyKey },
  });
  const replay = await request(`/payments/orders/${order.orderNumber}/initiate`, {
    token: customer,
    method: "POST",
    body: { ...basePayment, idempotencyKey },
  });
  assert(payment.id === replay.id && replay.status === "PENDING", "Payment replay was not stable.");
  for (const altered of [
    { ...basePayment, amountMinor: amountMinor + 1 },
    { ...basePayment, currency: "USD" },
    { ...basePayment, paymentMethod: "CARD" },
  ]) {
    await request(`/payments/orders/${order.orderNumber}/initiate`, {
      token: customer,
      method: "POST",
      body: { ...altered, idempotencyKey },
      expected: [409],
    });
  }
  const paymentCount = await pool.query(
    `SELECT COUNT(*)::int AS count FROM "Payment" WHERE "customerId" = (SELECT "id" FROM "User" WHERE "email" = $1) AND "idempotencyKey" = $2`,
    [customerEmail, idempotencyKey],
  );
  assert(paymentCount.rows[0].count === 1, "Duplicate payment rows were created.");

  const secondOrder = await request("/orders", {
    token: customer,
    method: "POST",
    body: { ...placement, idempotencyKey: unique("second-order") },
  });
  await request(`/payments/orders/${secondOrder.orderNumber}/initiate`, {
    token: customer,
    method: "POST",
    body: { ...basePayment, idempotencyKey },
    expected: [409],
  });
  await request(`/orders/${secondOrder.orderNumber}/cancel`, {
    token: customer,
    method: "POST",
    body: { reason: "Idempotency isolation test complete" },
  });
  const concurrentOrder = await request("/orders", {
    token: customer,
    method: "POST",
    body: { ...placement, idempotencyKey: unique("concurrent-order") },
  });
  const concurrentKey = unique("concurrent-payment");
  const concurrent = await Promise.all(
    Array.from({ length: 4 }, () =>
      request(`/payments/orders/${concurrentOrder.orderNumber}/initiate`, {
        token: customer,
        method: "POST",
        body: { ...basePayment, idempotencyKey: concurrentKey },
      }),
    ),
  );
  assert(
    new Set(concurrent.map((candidate) => candidate.id)).size === 1,
    "Concurrent retries diverged.",
  );
  const concurrentCount = await pool.query(
    `SELECT COUNT(*)::int AS count FROM "Payment" WHERE "customerId" = (SELECT "id" FROM "User" WHERE "email" = $1) AND "idempotencyKey" = $2`,
    [customerEmail, concurrentKey],
  );
  assert(concurrentCount.rows[0].count === 1, "Concurrent retries created duplicate payments.");
  const concurrentAuditCount = await pool.query(
    `SELECT COUNT(*)::int AS count FROM "PaymentAuditEvent" WHERE "paymentId" = $1`,
    [concurrent[0].id],
  );
  assert(
    concurrentAuditCount.rows[0].count === 2,
    "Concurrent retries duplicated payment effects.",
  );
  const concurrentCancellation = {
    eventId: unique("concurrent-cancel"),
    eventType: "payment.cancelled",
    providerReference: `local_${concurrent[0].id}`,
    status: "CANCELLED",
    amountMinor,
    currency: "INR",
  };
  await request("/payments/webhooks/LOCAL_TEST", {
    method: "POST",
    body: concurrentCancellation,
    headers: { "x-payment-signature": signature(concurrentCancellation) },
  });
  await request(`/orders/${concurrentOrder.orderNumber}/cancel`, {
    token: customer,
    method: "POST",
    body: { reason: "Concurrent idempotency test complete" },
  });
  pass(
    "Database idempotency",
    "Sequential and concurrent replays returned one payment; altered and cross-order reuse was rejected.",
  );

  await request(`/partner/orders/${order.orderNumber}/accept`, {
    token: partner,
    method: "POST",
    expected: [409],
  });
  const webhook = {
    eventId: unique("capture-event"),
    eventType: "payment.captured",
    providerReference: `local_${payment.id}`,
    status: "CAPTURED",
    amountMinor,
    currency: "INR",
  };
  await request("/payments/webhooks/LOCAL_TEST", {
    method: "POST",
    body: webhook,
    headers: { "x-payment-signature": "invalid" },
    expected: [401],
  });
  await request("/payments/webhooks/LOCAL_TEST", {
    method: "POST",
    body: webhook,
    expected: [401],
  });
  await request("/payments/webhooks/LOCAL_TEST", {
    method: "POST",
    body: { eventId: "malformed" },
    expected: [400],
  });
  for (const invalid of [
    { ...webhook, eventId: unique("wrong-reference"), providerReference: "local_unknown" },
    { ...webhook, eventId: unique("wrong-amount"), amountMinor: amountMinor + 1 },
    { ...webhook, eventId: unique("wrong-currency"), currency: "USD" },
  ]) {
    await request("/payments/webhooks/LOCAL_TEST", {
      method: "POST",
      body: invalid,
      headers: { "x-payment-signature": signature(invalid) },
      expected: [400],
    });
  }
  const captured = await request("/payments/webhooks/LOCAL_TEST", {
    method: "POST",
    body: webhook,
    headers: { "x-payment-signature": signature(webhook) },
  });
  assert(captured.payment.status === "CAPTURED" && captured.duplicate === false, "Capture failed.");
  const duplicate = await request("/payments/webhooks/LOCAL_TEST", {
    method: "POST",
    body: webhook,
    headers: { "x-payment-signature": signature(webhook) },
  });
  assert(duplicate.duplicate === true, "Duplicate provider event was not recognized.");
  const invalidTerminal = { ...webhook, eventId: unique("late-failure"), status: "FAILED" };
  await request("/payments/webhooks/LOCAL_TEST", {
    method: "POST",
    body: invalidTerminal,
    headers: { "x-payment-signature": signature(invalidTerminal) },
    expected: [409],
  });
  const webhookCount = await pool.query(
    `SELECT COUNT(*)::int AS count FROM "PaymentWebhookEvent" WHERE "paymentId" = $1`,
    [payment.id],
  );
  const auditCount = await pool.query(
    `SELECT COUNT(*)::int AS count FROM "PaymentAuditEvent" WHERE "paymentId" = $1`,
    [payment.id],
  );
  assert(webhookCount.rows[0].count === 1, "Duplicate or invalid webhook was persisted.");
  assert(auditCount.rows[0].count === 3, "Payment audit trail is incomplete.");
  assert(
    !/providerReference|idempotencyKey|signature|payloadHash/.test(
      JSON.stringify(captured.payment),
    ),
    "Internal payment fields leaked to the public response.",
  );
  pass(
    "Signed webhook state machine",
    "Missing/bad signatures, malformed payload, bad correlation, amount/currency mismatch, and terminal overwrite were rejected; capture persisted once and duplicate delivery was safe.",
  );

  const [customerPaid, partnerPaid] = await Promise.all([
    request(`/orders/${order.orderNumber}`, { token: customer }),
    request(`/partner/orders/${order.orderNumber}`, { token: partner }),
  ]);
  assert(
    customerPaid.paymentState === "PAID" && partnerPaid.paymentState === "PAID",
    "Captured payment did not propagate to order views.",
  );
  await request(`/partner/orders/${order.orderNumber}/accept`, { token: partner, method: "POST" });
  await request(`/partner/orders/${order.orderNumber}/start-preparing`, {
    token: partner,
    method: "POST",
  });
  await request(`/partner/orders/${order.orderNumber}/mark-ready`, {
    token: partner,
    method: "POST",
  });
  const available = await request("/delivery/requests", { token: delivery });
  const assignment = available.find((candidate) => candidate.orderNumber === order.orderNumber);
  assert(assignment, "Paid ready order did not enter the delivery queue.");
  await request(`/delivery/assignments/${assignment.id}/accept`, {
    token: delivery,
    method: "POST",
    body: { idempotencyKey: unique("delivery-accept") },
  });
  await request(`/delivery/assignments/${assignment.id}/confirm-pickup`, {
    token: delivery,
    method: "POST",
    body: { idempotencyKey: unique("pickup") },
  });
  await request(`/delivery/assignments/${assignment.id}/start-delivery`, {
    token: delivery,
    method: "POST",
    body: { idempotencyKey: unique("start-delivery") },
  });
  await request(`/delivery/assignments/${assignment.id}/complete`, {
    token: delivery,
    method: "POST",
    body: { idempotencyKey: unique("complete") },
  });
  const delivered = await request(`/orders/${order.orderNumber}`, { token: customer });
  assert(
    delivered.status === "DELIVERED" && delivered.paymentState === "PAID",
    "Paid delivery regressed.",
  );
  pass(
    "Cross-product lifecycle",
    "PAID propagated to customer and restaurant, then the order completed through delivery.",
  );

  const codOrder = await request("/orders", {
    token: customer,
    method: "POST",
    body: { ...placement, paymentMethod: "COD", idempotencyKey: unique("cod-order") },
  });
  assert(codOrder.paymentState === "COD", "COD order payment state changed.");
  await request(`/payments/orders/${codOrder.orderNumber}/initiate`, {
    token: customer,
    method: "POST",
    body: { ...basePayment, idempotencyKey: unique("cod-payment") },
    expected: [409],
  });
  const codPayments = await pool.query(
    `SELECT COUNT(*)::int AS count FROM "Payment" p JOIN "Order" o ON o."id" = p."orderId" WHERE o."orderNumber" = $1`,
    [codOrder.orderNumber],
  );
  assert(codPayments.rows[0].count === 0, "COD created a payment attempt.");
  await request(`/orders/${codOrder.orderNumber}/cancel`, {
    token: customer,
    method: "POST",
    body: { reason: "COD regression test complete" },
  });
  pass("COD regression", "COD remains NOT_REQUIRED and creates no Payment record.");

  console.log(
    JSON.stringify(
      { status: "PASS", orderNumber: order.orderNumber, paymentId: payment.id, results },
      null,
      2,
    ),
  );
} finally {
  await pool.end();
}

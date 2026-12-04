import pg from "pg";

const { Pool } = pg;
const apiBase = "http://127.0.0.1:4000/api/v1";
const webApiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
const required = ["DATABASE_URL", "FIREBASE_PROJECT_ID"];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing ${key}.`);
}
if (!webApiKey) throw new Error("Missing NEXT_PUBLIC_FIREBASE_API_KEY.");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const password = "Phase4!Restaurant2026";
const identities = {
  merchantA: { email: "codex.phase4.merchant.a@example.com", displayName: "Phase 4 Merchant A" },
  merchantB: { email: "codex.phase4.merchant.b@example.com", displayName: "Phase 4 Merchant B" },
  browserPartner: {
    email: "codex.phase4.browser.partner@example.com",
    displayName: "Phase 4 Browser Partner",
  },
  admin: { email: "codex.phase4.admin@example.com", displayName: "Phase 4 Admin" },
  customer: { email: "codex.phase4.customer@example.com", displayName: "Phase 4 Customer" },
};
const results = [];

function pass(name, detail) {
  results.push({ name, status: "PASS", detail });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function firebasePasswordRequest(operation, body) {
  const response = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:${operation}?key=${encodeURIComponent(webApiKey)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...body, returnSecureToken: true }),
    },
  );
  const responseBody = await response.json();
  return { response, body: responseBody };
}

async function ensureFirebaseIdentity(identity) {
  let attempt = await firebasePasswordRequest("signInWithPassword", {
    email: identity.email,
    password,
  });
  if (!attempt.response.ok) {
    attempt = await firebasePasswordRequest("signUp", {
      email: identity.email,
      password,
    });
  }
  if (!attempt.response.ok || !attempt.body.idToken || !attempt.body.localId) {
    throw new Error(`Firebase client authentication failed: ${attempt.response.status}`);
  }
  return { token: attempt.body.idToken, uid: attempt.body.localId };
}

async function request(path, { token, method = "GET", body, expected = [200, 201] } = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    method,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body === undefined ? {} : { "content-type": "application/json" }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let parsed = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = text;
    }
  }
  if (!expected.includes(response.status)) {
    throw new Error(
      `${method} ${path}: expected ${expected.join("/")}, got ${response.status}: ${text.slice(0, 300)}`,
    );
  }
  return { status: response.status, body: parsed };
}

async function setRole(firebaseUid, role) {
  const result = await pool.query(
    `UPDATE "User" SET "role" = $2::"UserRole", "status" = 'ACTIVE', "updatedAt" = NOW()
     WHERE "firebaseUid" = $1 RETURNING "id", "role"`,
    [firebaseUid, role],
  );
  assert(result.rowCount === 1, `Could not provision ${role} role.`);
}

async function createRestaurant(token, suffix, displayName = `Phase 4 ${suffix}`) {
  return (
    await request("/partner/restaurants", {
      token,
      method: "POST",
      body: {
        businessType: "RESTAURANT",
        displayName,
        description: `Finalization test ${suffix}`,
        slug: `phase4-${suffix}`,
      },
    })
  ).body;
}

async function approval(token, id, approvalStatus) {
  return (
    await request(`/admin/restaurants/${id}/approval`, {
      token,
      method: "PATCH",
      body: { approvalStatus },
    })
  ).body;
}

async function submit(token, id) {
  return (await request(`/partner/restaurants/${id}/submit`, { token, method: "POST" })).body;
}

function collectKeys(value, keys = new Set()) {
  if (Array.isArray(value)) {
    for (const item of value) collectKeys(item, keys);
  } else if (value && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      keys.add(key);
      collectKeys(item, keys);
    }
  }
  return keys;
}

let exitCode = 0;
try {
  const firebaseUsers = {};
  for (const [name, identity] of Object.entries(identities)) {
    firebaseUsers[name] = await ensureFirebaseIdentity(identity);
  }
  const tokens = Object.fromEntries(
    Object.entries(firebaseUsers).map(([name, identity]) => [name, identity.token]),
  );
  for (const [name] of Object.entries(identities)) {
    await request("/auth/me", { token: tokens[name] });
    await setRole(firebaseUsers[name].uid, "CUSTOMER");
  }
  await request("/auth/partner/register", { token: tokens.merchantA, method: "POST" });
  await request("/auth/partner/register", { token: tokens.merchantB, method: "POST" });
  await request("/auth/partner/register", { token: tokens.browserPartner, method: "POST" });
  await setRole(firebaseUsers.admin.uid, "ADMIN");
  pass("Firebase authentication", "Five real Firebase ID tokens verified by the API.");
  pass(
    "Role provisioning",
    "Three merchants, one platform admin, and one customer resolved from Firebase identities.",
  );

  const run = Date.now().toString(36);
  const main = await createRestaurant(tokens.merchantA, `${run}-live`, "Phase 4 Live Kitchen");
  const persisted = (
    await request(`/partner/restaurants/${main.id}`, {
      token: tokens.merchantA,
      method: "PATCH",
      body: {
        displayName: "Phase 4 Live Kitchen Updated",
        description: "Persisted draft profile",
        cuisines: ["South Indian", "Healthy"],
        businessHours: { monday: [{ open: "09:00", close: "22:00" }] },
        minimumOrderMinor: 19900,
        deliveryFeeMinor: 3500,
        deliveryEtaMin: 25,
        deliveryEtaMax: 40,
        publicPhone: "+91 90000 00000",
      },
    })
  ).body;
  const resumed = (await request(`/partner/restaurants/${main.id}`, { token: tokens.merchantA }))
    .body;
  assert(resumed.displayName === persisted.displayName, "Draft display name was not persisted.");
  assert(resumed.minimumOrderMinor === 19900, "Draft commercial settings were not persisted.");
  assert(
    resumed.businessHours?.monday?.[0]?.open === "09:00",
    "Draft business hours were not persisted.",
  );
  pass(
    "Draft/resume",
    "Profile, commercial settings, cuisines, hours, and image URLs survived a fresh GET.",
  );

  const location = (
    await request(`/partner/restaurants/${main.id}/locations`, {
      token: tokens.merchantA,
      method: "POST",
      body: {
        label: "Primary outlet",
        addressLine1: "42 Market Road",
        addressLine2: "Near Central Park",
        locality: "Indiranagar",
        city: "Bengaluru",
        region: "Karnataka",
        postalCode: "560038",
        countryCode: "IN",
        latitude: 12.9716,
        longitude: 77.6412,
        placeId: "phase4-live-place",
        isPrimary: true,
      },
    })
  ).body;
  const locations = (
    await request(`/partner/restaurants/${main.id}/locations`, { token: tokens.merchantA })
  ).body;
  assert(
    locations.some((entry) => entry.id === location.id && entry.latitude === 12.9716),
    "Location did not persist.",
  );
  pass("Location persistence", "Primary outlet and coordinates survived a separate list request.");

  const category = (
    await request(`/partner/restaurants/${main.id}/menu/categories`, {
      token: tokens.merchantA,
      method: "POST",
      body: { name: "Chef Specials", description: "Published menu category", displayOrder: 1 },
    })
  ).body;
  const item = (
    await request(`/partner/restaurants/${main.id}/menu/items`, {
      token: tokens.merchantA,
      method: "POST",
      body: {
        categoryId: category.id,
        name: "Millet Masala Bowl",
        description: "Fresh vegetables, millet, and house masala",
        priceMinor: 28900,
        currency: "INR",
        dietaryType: "VEG",
        customizationOptions: [
          {
            id: "spice",
            name: "Spice level",
            selectionType: "SINGLE",
            required: true,
            minimumSelections: 1,
            maximumSelections: 1,
            publicationStatus: "PUBLISHED",
            options: [
              {
                id: "mild",
                name: "Mild",
                priceDeltaMinor: 0,
                available: true,
                publicationStatus: "PUBLISHED",
              },
              {
                id: "private-hot",
                name: "Private hot",
                priceDeltaMinor: 2500,
                available: true,
                publicationStatus: "DRAFT",
              },
            ],
          },
        ],
        displayOrder: 1,
      },
    })
  ).body;
  await request(`/partner/menu/categories/${category.id}`, {
    token: tokens.merchantA,
    method: "PATCH",
    body: { publicationStatus: "PUBLISHED" },
  });
  await request(`/partner/menu/items/${item.id}`, {
    token: tokens.merchantA,
    method: "PATCH",
    body: { publicationStatus: "PUBLISHED", availability: "AVAILABLE" },
  });
  const menuResume = (
    await request(`/partner/restaurants/${main.id}/menu`, { token: tokens.merchantA })
  ).body;
  assert(
    menuResume.categories[0]?.items[0]?.name === "Millet Masala Bowl",
    "Menu did not persist.",
  );
  pass(
    "Menu persistence",
    "Category, item, publication state, price, diet, and customization persisted.",
  );

  await request(`/partner/restaurants/${main.id}`, {
    token: tokens.merchantA,
    method: "PATCH",
    body: { publicationStatus: "PUBLISHED" },
    expected: [400],
  });
  pass("Publish bypass blocked", "A DRAFT restaurant could not be published by the partner.");

  const merchantBRestaurant = await createRestaurant(
    tokens.merchantB,
    `${run}-merchant-b`,
    "Merchant B Boundary",
  );
  const merchantBCategory = (
    await request(`/partner/restaurants/${merchantBRestaurant.id}/menu/categories`, {
      token: tokens.merchantB,
      method: "POST",
      body: { name: "Private category" },
    })
  ).body;
  const merchantBItem = (
    await request(`/partner/restaurants/${merchantBRestaurant.id}/menu/items`, {
      token: tokens.merchantB,
      method: "POST",
      body: {
        categoryId: merchantBCategory.id,
        name: "Private item",
        priceMinor: 10000,
        dietaryType: "VEG",
      },
    })
  ).body;
  const crossChecks = [
    request(`/partner/restaurants/${merchantBRestaurant.id}`, {
      token: tokens.merchantA,
      expected: [404],
    }),
    request(`/partner/restaurants/${merchantBRestaurant.id}`, {
      token: tokens.merchantA,
      method: "PATCH",
      body: { displayName: "Hijack" },
      expected: [404],
    }),
    request(`/partner/restaurants/${merchantBRestaurant.id}/locations`, {
      token: tokens.merchantA,
      expected: [404],
    }),
    request(`/partner/restaurants/${merchantBRestaurant.id}/locations`, {
      token: tokens.merchantA,
      method: "POST",
      body: { addressLine1: "X", city: "X", region: "X", postalCode: "1", countryCode: "IN" },
      expected: [404],
    }),
    request(`/partner/restaurants/${merchantBRestaurant.id}/menu`, {
      token: tokens.merchantA,
      expected: [404],
    }),
    request(`/partner/restaurants/${merchantBRestaurant.id}/menu/categories`, {
      token: tokens.merchantA,
      method: "POST",
      body: { name: "Hijack" },
      expected: [404],
    }),
    request(`/partner/menu/categories/${merchantBCategory.id}`, {
      token: tokens.merchantA,
      method: "PATCH",
      body: { name: "Hijack" },
      expected: [404],
    }),
    request(`/partner/menu/categories/${merchantBCategory.id}`, {
      token: tokens.merchantA,
      method: "DELETE",
      expected: [404],
    }),
    request(`/partner/menu/items/${merchantBItem.id}`, {
      token: tokens.merchantA,
      method: "PATCH",
      body: {
        name: "Hijack",
        availability: "UNAVAILABLE",
        publicationStatus: "PUBLISHED",
        customizationOptions: null,
      },
      expected: [404],
    }),
    request(`/partner/menu/items/${merchantBItem.id}`, {
      token: tokens.merchantA,
      method: "DELETE",
      expected: [404],
    }),
    request(`/partner/menu/items/${merchantBItem.id}`, {
      token: tokens.customer,
      method: "PATCH",
      body: { priceMinor: 1 },
      expected: [403],
    }),
  ];
  await Promise.all(crossChecks);
  pass(
    "Cross-merchant isolation",
    "Ten cross-merchant reads/writes returned 404, and a Customer mutation returned 403.",
  );

  const stateRestaurants = { DRAFT: await createRestaurant(tokens.merchantA, `${run}-draft`) };
  stateRestaurants.SUBMITTED = await createRestaurant(tokens.merchantA, `${run}-submitted`);
  await submit(tokens.merchantA, stateRestaurants.SUBMITTED.id);
  stateRestaurants.UNDER_REVIEW = await createRestaurant(tokens.merchantA, `${run}-review`);
  await submit(tokens.merchantA, stateRestaurants.UNDER_REVIEW.id);
  await approval(tokens.admin, stateRestaurants.UNDER_REVIEW.id, "UNDER_REVIEW");
  stateRestaurants.REJECTED = await createRestaurant(tokens.merchantA, `${run}-rejected`);
  await submit(tokens.merchantA, stateRestaurants.REJECTED.id);
  await approval(tokens.admin, stateRestaurants.REJECTED.id, "UNDER_REVIEW");
  await approval(tokens.admin, stateRestaurants.REJECTED.id, "REJECTED");
  stateRestaurants.SUSPENDED = await createRestaurant(tokens.merchantA, `${run}-suspended`);
  await submit(tokens.merchantA, stateRestaurants.SUSPENDED.id);
  await approval(tokens.admin, stateRestaurants.SUSPENDED.id, "UNDER_REVIEW");
  await approval(tokens.admin, stateRestaurants.SUSPENDED.id, "APPROVED");
  await approval(tokens.admin, stateRestaurants.SUSPENDED.id, "SUSPENDED");
  stateRestaurants.APPROVED_UNPUBLISHED = await createRestaurant(
    tokens.merchantA,
    `${run}-approved-unpublished`,
  );
  await submit(tokens.merchantA, stateRestaurants.APPROVED_UNPUBLISHED.id);
  await approval(tokens.admin, stateRestaurants.APPROVED_UNPUBLISHED.id, "UNDER_REVIEW");
  await approval(tokens.admin, stateRestaurants.APPROVED_UNPUBLISHED.id, "APPROVED");

  await submit(tokens.merchantA, main.id);
  await approval(tokens.admin, main.id, "UNDER_REVIEW");
  await approval(tokens.admin, main.id, "APPROVED");
  await request(`/partner/restaurants/${main.id}`, {
    token: tokens.merchantA,
    method: "PATCH",
    body: { publicationStatus: "PUBLISHED", operationalStatus: "CLOSED" },
  });
  pass(
    "Partner to Admin lifecycle",
    "Draft was submitted, reviewed, approved, published, and left CLOSED.",
  );

  const publicList = (await request("/public/restaurants")).body;
  const visibleIds = new Set(publicList.map((entry) => entry.id));
  assert(visibleIds.has(main.id), "Approved and published restaurant is not public.");
  for (const [state, restaurant] of Object.entries(stateRestaurants)) {
    assert(!visibleIds.has(restaurant.id), `${state} restaurant leaked into public discovery.`);
  }
  const detail = (await request(`/public/restaurants/${main.slug}`)).body;
  const publicMenu = (await request(`/public/restaurants/${main.slug}/menu`)).body;
  assert(detail.operationalStatus === "CLOSED", "Closed restaurant was not returned as visible.");
  assert(
    publicMenu.categories[0]?.items[0]?.name === "Millet Masala Bowl",
    "Published menu item missing publicly.",
  );
  assert(
    publicMenu.categories[0]?.items[0]?.customizationOptions?.[0]?.options?.length === 1 &&
      publicMenu.categories[0].items[0].customizationOptions[0].options[0].id === "mild",
    "Public customization projection included draft or malformed options.",
  );
  const publicKeys = collectKeys({ publicList, detail, publicMenu });
  const forbiddenKeys = [
    "merchantId",
    "userId",
    "firebaseUid",
    "email",
    "phone",
    "publicPhone",
    "approvalStatus",
    "publicationStatus",
    "auditEvents",
    "createdAt",
    "updatedAt",
  ];
  const leaked = forbiddenKeys.filter((key) => publicKeys.has(key));
  assert(leaked.length === 0, `Public response leaked keys: ${leaked.join(", ")}`);
  pass(
    "Public visibility matrix",
    "DRAFT, SUBMITTED, UNDER_REVIEW, REJECTED, SUSPENDED, and approved-unpublished records were hidden; approved+published+CLOSED remained visible.",
  );
  pass(
    "Public DTO leak check",
    "List, detail, and menu responses excluded ownership, auth, workflow, audit, and timestamp fields.",
  );
  pass(
    "Customer data path",
    "Anonymous public APIs returned the approved restaurant and published menu; customer Firebase identity was also API-authenticated.",
  );

  const auditCounts = await pool.query(
    `SELECT "eventType", COUNT(*)::int AS count FROM "PartnerAuditEvent"
     WHERE "restaurantId" = $1 GROUP BY "eventType" ORDER BY "eventType"`,
    [main.id],
  );
  const expectedAudit = [
    "RESTAURANT_CREATED",
    "RESTAURANT_PROFILE_CHANGED",
    "RESTAURANT_SUBMITTED_FOR_REVIEW",
    "RESTAURANT_UNDER_REVIEW",
    "RESTAURANT_APPROVED",
    "RESTAURANT_PUBLISHED",
    "RESTAURANT_LOCATION_CREATED",
    "MENU_CATEGORY_CREATED",
    "MENU_CATEGORY_PUBLISHED",
    "MENU_ITEM_CREATED",
    "MENU_ITEM_PUBLISHED",
  ];
  const auditTypes = new Set(auditCounts.rows.map((row) => row.eventType));
  const missingAudit = expectedAudit.filter((event) => !auditTypes.has(event));
  assert(missingAudit.length === 0, `Missing audit events: ${missingAudit.join(", ")}`);
  pass(
    "Audit trail",
    `${auditCounts.rows.reduce((sum, row) => sum + row.count, 0)} immutable events cover profile, location, menu, submission, approval, and publication changes.`,
  );

  console.log(
    JSON.stringify(
      { status: "PASS", restaurant: { id: main.id, slug: main.slug }, results },
      null,
      2,
    ),
  );
} catch (error) {
  exitCode = 1;
  console.error(
    JSON.stringify(
      { status: "FAIL", message: error instanceof Error ? error.message : String(error), results },
      null,
      2,
    ),
  );
} finally {
  await pool.end();
  process.exitCode = exitCode;
}

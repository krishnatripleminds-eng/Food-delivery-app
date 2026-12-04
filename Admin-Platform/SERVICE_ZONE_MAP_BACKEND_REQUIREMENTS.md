# Service Zone Map - Backend Requirements

## Current State

The Mealora Admin Service Zones page now includes a fully functional interactive map component (`ServiceZoneMap`) that:
- Renders service zones as circular coverage areas on a MapLibre GL map
- Displays zone markers with names
- Supports zone selection (click marker or table row)
- Supports editing zone center coordinates by clicking on the map
- Shows active/inactive states with distinct colors
- Highlights selected zone with accent color
- Synchronizes map and table selection
- Handles missing coordinates gracefully
- Shows appropriate loading, error, and empty states

## Backend Database Schema (Already Supports Coordinates)

The Prisma schema (`packages/database/prisma/schema.prisma`) already includes coordinate fields:

```prisma
model ServiceZone {
  id           String   @id @default(uuid()) @db.Uuid
  name         String   @unique
  city         String
  latitude     Decimal? @db.Decimal(9, 6)  // ✅ Already exists
  longitude    Decimal? @db.Decimal(9, 6)  // ✅ Already exists
  radiusKm     Int
  active       Boolean  @default(true)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
}
```

## Missing Backend API Implementation

The backend repository (`apps/api/src/admin-platform/admin-platform.repository.ts`) does NOT persist coordinates:

### Current Implementation (Missing Coordinates)

**createZone** (line 57-63):
```typescript
async createZone(values: Record<string, unknown>, actorId: string) {
  const result = await this.pool.query(
    `INSERT INTO "ServiceZone" ("id","name","city","radiusKm","active") VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [randomUUID(), values.name, values.city, values.radiusKm, values.active ?? true],
  );
  // ...
}
```

**updateZone** (line 65-71):
```typescript
async updateZone(id: string, values: Record<string, unknown>, actorId: string) {
  const result = await this.pool.query(
    `UPDATE "ServiceZone" SET "name"=COALESCE($1,"name"),"city"=COALESCE($2,"city"),"radiusKm"=COALESCE($3,"radiusKm"),"active"=COALESCE($4,"active"),"updatedAt"=NOW() WHERE "id"=$5 RETURNING *`,
    [values.name ?? null, values.city ?? null, values.radiusKm ?? null, values.active ?? null, id],
  );
  // ...
}
```

**listZones** (line 53-55):
```typescript
async listZones() {
  const result = await this.pool.query(`SELECT * FROM "ServiceZone" ORDER BY "name"`);
  return result.rows;  // Should include latitude, longitude
}
```

## Required Backend Changes

### 1. Update `createZone` to Accept and Persist Coordinates

```typescript
async createZone(values: Record<string, unknown>, actorId: string) {
  const latitude = values.latitude !== undefined && values.latitude !== null 
    ? Number(values.latitude) 
    : null;
  const longitude = values.longitude !== undefined && values.longitude !== null 
    ? Number(values.longitude) 
    : null;

  // Validate coordinate ranges if provided
  if (latitude !== null && (latitude < -90 || latitude > 90)) {
    throw new BadRequestException("Latitude must be between -90 and 90");
  }
  if (longitude !== null && (longitude < -180 || longitude > 180)) {
    throw new BadRequestException("Longitude must be between -180 and 180");
  }

  const result = await this.pool.query(
    `INSERT INTO "ServiceZone" ("id","name","city","latitude","longitude","radiusKm","active") 
     VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
    [randomUUID(), values.name, values.city, latitude, longitude, values.radiusKm, values.active ?? true],
  );
  await this.audit(actorId, "SERVICE_ZONE_CREATED", "ServiceZone", String(result.rows[0].id), values);
  return result.rows[0];
}
```

### 2. Update `updateZone` to Accept and Persist Coordinates

```typescript
async updateZone(id: string, values: Record<string, unknown>, actorId: string) {
  const latitude = values.latitude !== undefined 
    ? (values.latitude === null ? null : Number(values.latitude))
    : undefined;
  const longitude = values.longitude !== undefined 
    ? (values.longitude === null ? null : Number(values.longitude))
    : undefined;

  // Validate coordinate ranges if provided
  if (latitude !== undefined && latitude !== null && (latitude < -90 || latitude > 90)) {
    throw new BadRequestException("Latitude must be between -90 and 90");
  }
  if (longitude !== undefined && longitude !== null && (longitude < -180 || longitude > 180)) {
    throw new BadRequestException("Longitude must be between -180 and 180");
  }

  // Build dynamic query
  const updates: string[] = [];
  const params: unknown[] = [];
  let paramIndex = 1;

  if (values.name !== undefined) {
    updates.push(`"name"=COALESCE($${paramIndex},"name")`);
    params.push(values.name ?? null);
    paramIndex++;
  }
  if (values.city !== undefined) {
    updates.push(`"city"=COALESCE($${paramIndex},"city")`);
    params.push(values.city ?? null);
    paramIndex++;
  }
  if (values.radiusKm !== undefined) {
    updates.push(`"radiusKm"=COALESCE($${paramIndex},"radiusKm")`);
    params.push(values.radiusKm ?? null);
    paramIndex++;
  }
  if (latitude !== undefined) {
    updates.push(`"latitude"=COALESCE($${paramIndex},"latitude")`);
    params.push(latitude);
    paramIndex++;
  }
  if (longitude !== undefined) {
    updates.push(`"longitude"=COALESCE($${paramIndex},"longitude")`);
    params.push(longitude);
    paramIndex++;
  }
  if (values.active !== undefined) {
    updates.push(`"active"=COALESCE($${paramIndex},"active")`);
    params.push(values.active ?? null);
    paramIndex++;
  }

  if (updates.length === 0) {
    return this.pool.query(`SELECT * FROM "ServiceZone" WHERE "id"=$1`, [id]).then(r => r.rows[0] ?? null);
  }

  updates.push(`"updatedAt"=NOW()`);
  params.push(id);

  const result = await this.pool.query(
    `UPDATE "ServiceZone" SET ${updates.join(",")} WHERE "id"=$${paramIndex} RETURNING *`,
    params,
  );
  if (result.rows[0]) await this.audit(actorId, "SERVICE_ZONE_UPDATED", "ServiceZone", id, values);
  return result.rows[0] ?? null;
}
```

### 3. Update Service Layer Validation

In `apps/api/src/admin-platform/admin-platform.service.ts`, the `zone` method (line 36) should accept optional coordinates:

```typescript
private zone(body: Record<string, unknown>, partial = false) {
  const radius = body.radiusKm === undefined ? undefined : Number(body.radiusKm);
  const latitude = body.latitude === undefined ? undefined : (body.latitude === null ? null : Number(body.latitude));
  const longitude = body.longitude === undefined ? undefined : (body.longitude === null ? null : Number(body.longitude));

  if (!partial && (typeof body.name !== "string" || typeof body.city !== "string" || radius === undefined || !Number.isInteger(radius) || radius < 1 || radius > 100)) {
    throw new BadRequestException("name, city, and a valid radiusKm are required.");
  }
  
  if (latitude !== undefined && latitude !== null && (latitude < -90 || latitude > 90)) {
    throw new BadRequestException("Latitude must be between -90 and 90");
  }
  if (longitude !== undefined && longitude !== null && (longitude < -180 || longitude > 180)) {
    throw new BadRequestException("Longitude must be between -180 and 180");
  }

  return {
    name: typeof body.name === "string" ? body.name.trim() : undefined,
    city: typeof body.city === "string" ? body.city.trim() : undefined,
    radiusKm: radius,
    latitude: latitude,
    longitude: longitude,
    active: typeof body.active === "boolean" ? body.active : undefined,
  };
}
```

### 4. Update Frontend API Service

The frontend API service (`apps/web/src/services/admin-platform-api-service.ts`) already defines the types correctly. The `createZone` and `updateZone` calls should include coordinates:

```typescript
// In ServiceZonesView.handleCreate:
await adminPlatformApiService.createZone({
  name: createName,
  city: createCity,
  radiusKm: createRadiusKm,
  active: true,
  latitude: createCoordinate?.latitude ?? null,
  longitude: createCoordinate?.longitude ?? null,
});

// In ServiceZonesView.handleUpdate:
await adminPlatformApiService.updateZone(editingZoneId, {
  name: editName,
  city: editCity,
  radiusKm: editRadiusKm,
  active: editActive,
  latitude: editCoordinate?.latitude ?? null,
  longitude: editCoordinate?.longitude ?? null,
});
```

## Frontend Integration (Already Complete)

The frontend components are fully implemented and ready:

1. **ServiceZoneMap** (`apps/web/src/components/ui/service-zone-map.tsx`) - Interactive MapLibre GL map
2. **ServiceZonesView** (`apps/web/src/features/admin/admin-portal-page.tsx`) - Complete CRUD with map integration
3. **Geocoding** (`apps/web/src/services/geocoding.ts`) - City to coordinate conversion
4. **Types** (`apps/web/src/services/admin-platform-api-service.ts`) - ServiceZone with coordinate support
5. **Styling** - Consistent with Mealora bright design system

## MapTiler API Key Requirement

The map requires a MapTiler API key in the environment:

```bash
# In apps/web/.env.local
NEXT_PUBLIC_MAPTILER_API_KEY=your_maptiler_key_here
```

Without this key, the map shows an appropriate "Map unavailable" message with instructions.

## Summary of Requirements

| Requirement | Status | Notes |
|------------|--------|-------|
| Database schema supports coordinates | ✅ Done | latitude, longitude in Prisma schema |
| Backend createZone persists coordinates | ❌ Missing | Need to add latitude/longitude to INSERT |
| Backend updateZone persists coordinates | ❌ Missing | Need to add latitude/longitude to UPDATE |
| Backend listZones returns coordinates | ⚠️ Partial | SELECT * returns them but not mapped in service |
| Frontend types support coordinates | ✅ Done | ServiceZoneCoordinate interface exists |
| Frontend map component | ✅ Done | MapLibre GL with circles, markers, selection |
| Frontend geocoding | ✅ Done | Nominatim + known Indian cities |
| Frontend create/edit with map integration | ✅ Done | Click map to select center |
| MapTiler key configuration | ⚠️ Needed | Add to .env.local |

## Testing Requirements

Once backend changes are deployed:

1. **Create zone with coordinates**: Verify zone appears on map at correct location
2. **Edit zone coordinates via map click**: Verify map click updates coordinate input
3. **Edit zone coordinates via geocode**: Verify city name geocodes to coordinates
4. **Persistence**: Reload page, verify coordinates persist
5. **Map bounds**: Verify map fits to all zones with coordinates
6. **Empty state**: Verify appropriate message when no zones have coordinates
7. **Error handling**: Verify map shows error state when tile loading fails
ALTER TYPE "RestaurantOrderStatus" ADD VALUE IF NOT EXISTS 'ASSIGNED';
ALTER TYPE "RestaurantOrderStatus" ADD VALUE IF NOT EXISTS 'PICKED_UP';
ALTER TYPE "RestaurantOrderStatus" ADD VALUE IF NOT EXISTS 'OUT_FOR_DELIVERY';
ALTER TYPE "RestaurantOrderStatus" ADD VALUE IF NOT EXISTS 'DELIVERED';

CREATE TYPE "DeliveryAssignmentStatus" AS ENUM (
  'AVAILABLE',
  'ASSIGNED',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED'
);

CREATE TABLE "DeliveryAssignment" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "deliveryPartnerId" UUID,
  "status" "DeliveryAssignmentStatus" NOT NULL DEFAULT 'AVAILABLE',
  "acceptedAt" TIMESTAMP(3),
  "pickedUpAt" TIMESTAMP(3),
  "outForDeliveryAt" TIMESTAMP(3),
  "deliveredAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeliveryAssignment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeliveryAssignmentRejection" (
  "id" UUID NOT NULL,
  "assignmentId" UUID NOT NULL,
  "deliveryPartnerId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeliveryAssignmentRejection_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeliveryAssignmentEvent" (
  "id" UUID NOT NULL,
  "assignmentId" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "fromStatus" "DeliveryAssignmentStatus",
  "toStatus" "DeliveryAssignmentStatus" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeliveryAssignmentEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeliveryAssignment_orderId_key" ON "DeliveryAssignment"("orderId");
CREATE INDEX "DeliveryAssignment_status_createdAt_idx" ON "DeliveryAssignment"("status", "createdAt");
CREATE INDEX "DeliveryAssignment_deliveryPartnerId_status_idx" ON "DeliveryAssignment"("deliveryPartnerId", "status");
CREATE UNIQUE INDEX "DeliveryAssignment_one_active_partner_idx"
  ON "DeliveryAssignment"("deliveryPartnerId")
  WHERE "deliveryPartnerId" IS NOT NULL
    AND "status" IN ('ASSIGNED', 'PICKED_UP', 'OUT_FOR_DELIVERY');

CREATE UNIQUE INDEX "DeliveryAssignmentRejection_assignmentId_deliveryPartnerId_key"
  ON "DeliveryAssignmentRejection"("assignmentId", "deliveryPartnerId");
CREATE INDEX "DeliveryAssignmentRejection_deliveryPartnerId_createdAt_idx"
  ON "DeliveryAssignmentRejection"("deliveryPartnerId", "createdAt");

CREATE UNIQUE INDEX "DeliveryAssignmentEvent_actorUserId_idempotencyKey_key"
  ON "DeliveryAssignmentEvent"("actorUserId", "idempotencyKey");
CREATE INDEX "DeliveryAssignmentEvent_assignmentId_createdAt_idx"
  ON "DeliveryAssignmentEvent"("assignmentId", "createdAt");

ALTER TABLE "DeliveryAssignment"
  ADD CONSTRAINT "DeliveryAssignment_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryAssignment"
  ADD CONSTRAINT "DeliveryAssignment_deliveryPartnerId_fkey"
  FOREIGN KEY ("deliveryPartnerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryAssignmentRejection"
  ADD CONSTRAINT "DeliveryAssignmentRejection_assignmentId_fkey"
  FOREIGN KEY ("assignmentId") REFERENCES "DeliveryAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryAssignmentRejection"
  ADD CONSTRAINT "DeliveryAssignmentRejection_deliveryPartnerId_fkey"
  FOREIGN KEY ("deliveryPartnerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "DeliveryAssignmentEvent"
  ADD CONSTRAINT "DeliveryAssignmentEvent_assignmentId_fkey"
  FOREIGN KEY ("assignmentId") REFERENCES "DeliveryAssignment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeliveryAssignmentEvent"
  ADD CONSTRAINT "DeliveryAssignmentEvent_actorUserId_fkey"
  FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "DeliveryAssignment" ("id", "orderId", "status", "updatedAt")
SELECT gen_random_uuid(), "id", 'AVAILABLE', NOW()
FROM "Order"
WHERE "status" = 'READY_FOR_PICKUP'
ON CONFLICT ("orderId") DO NOTHING;

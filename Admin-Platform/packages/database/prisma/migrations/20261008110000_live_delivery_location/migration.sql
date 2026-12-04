CREATE TABLE "DeliveryLocation" (
  "id" UUID NOT NULL,
  "assignmentId" UUID NOT NULL,
  "latitude" DECIMAL(9, 6) NOT NULL,
  "longitude" DECIMAL(9, 6) NOT NULL,
  "accuracy" DECIMAL(10, 2) NOT NULL,
  "heading" DECIMAL(6, 2),
  "speed" DECIMAL(8, 2),
  "recordedAt" TIMESTAMP(3) NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "requestId" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeliveryLocation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeliveryLocation_assignmentId_key" ON "DeliveryLocation"("assignmentId");
CREATE UNIQUE INDEX "DeliveryLocation_requestId_key" ON "DeliveryLocation"("requestId");
CREATE INDEX "DeliveryLocation_recordedAt_idx" ON "DeliveryLocation"("recordedAt");

ALTER TABLE "DeliveryLocation"
  ADD CONSTRAINT "DeliveryLocation_assignmentId_fkey"
  FOREIGN KEY ("assignmentId") REFERENCES "DeliveryAssignment"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "DeliveryPartnerPresence" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "latitude" DECIMAL(9,6) NOT NULL,
  "longitude" DECIMAL(9,6) NOT NULL,
  "accuracy" DECIMAL(10,2) NOT NULL,
  "heading" DECIMAL(6,2),
  "speed" DECIMAL(8,2),
  "recordedAt" TIMESTAMP(3) NOT NULL,
  "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "requestId" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DeliveryPartnerPresence_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "DeliveryPartnerPresence_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "DeliveryPartnerPresence_userId_key" ON "DeliveryPartnerPresence"("userId");
CREATE UNIQUE INDEX "DeliveryPartnerPresence_requestId_key" ON "DeliveryPartnerPresence"("requestId");
CREATE INDEX "DeliveryPartnerPresence_recordedAt_idx" ON "DeliveryPartnerPresence"("recordedAt");

CREATE OR REPLACE FUNCTION reject_platform_audit_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'PlatformAuditEvent is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "PlatformAuditEvent_no_update"
BEFORE UPDATE OR DELETE ON "PlatformAuditEvent"
FOR EACH ROW EXECUTE FUNCTION reject_platform_audit_mutation();

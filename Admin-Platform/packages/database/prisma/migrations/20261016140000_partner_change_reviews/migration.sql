ALTER TABLE "PartnerAuditEvent"
  ADD COLUMN "reviewStatus" TEXT NOT NULL DEFAULT 'APPROVED',
  ADD COLUMN "reviewReason" TEXT,
  ADD COLUMN "reviewedBy" UUID,
  ADD COLUMN "reviewedAt" TIMESTAMP(3);

ALTER TABLE "PartnerAuditEvent"
  ADD CONSTRAINT "PartnerAuditEvent_reviewedBy_fkey"
  FOREIGN KEY ("reviewedBy") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "PartnerAuditEvent_reviewStatus_createdAt_idx"
  ON "PartnerAuditEvent"("reviewStatus", "createdAt");

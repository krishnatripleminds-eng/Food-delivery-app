CREATE TYPE "CodCollectionStatus" AS ENUM ('PENDING', 'COLLECTED', 'DISPUTED', 'WAIVED');
CREATE TYPE "SettlementBatchStatus" AS ENUM ('DRAFT', 'APPROVED', 'PAID', 'VOID');

CREATE TABLE "AccountingJournal" (
  "id" UUID NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourceId" UUID NOT NULL,
  "sourceEventId" TEXT NOT NULL,
  "postingReason" TEXT NOT NULL,
  "currency" TEXT NOT NULL,
  "postedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccountingJournal_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "AccountingJournal_source_key" ON "AccountingJournal"("sourceType","sourceId","sourceEventId","postingReason");
CREATE INDEX "AccountingJournal_postedAt_idx" ON "AccountingJournal"("postedAt");

CREATE TABLE "AccountingJournalLine" (
  "id" UUID NOT NULL,
  "journalId" UUID NOT NULL,
  "accountCode" TEXT NOT NULL,
  "debitMinor" INTEGER NOT NULL DEFAULT 0,
  "creditMinor" INTEGER NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL,
  "orderId" UUID,
  "restaurantId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AccountingJournalLine_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AccountingJournalLine_amount_check" CHECK ("debitMinor" >= 0 AND "creditMinor" >= 0 AND NOT ("debitMinor" > 0 AND "creditMinor" > 0))
);
CREATE INDEX "AccountingJournalLine_accountCode_createdAt_idx" ON "AccountingJournalLine"("accountCode","createdAt");
CREATE INDEX "AccountingJournalLine_orderId_idx" ON "AccountingJournalLine"("orderId");
CREATE INDEX "AccountingJournalLine_restaurantId_idx" ON "AccountingJournalLine"("restaurantId");
ALTER TABLE "AccountingJournalLine" ADD CONSTRAINT "AccountingJournalLine_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "AccountingJournal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AccountingJournalLine" ADD CONSTRAINT "AccountingJournalLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AccountingJournalLine" ADD CONSTRAINT "AccountingJournalLine_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "CodCollection" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "amountMinor" INTEGER NOT NULL,
  "currency" TEXT NOT NULL,
  "status" "CodCollectionStatus" NOT NULL DEFAULT 'PENDING',
  "evidenceType" TEXT NOT NULL,
  "evidenceReference" TEXT,
  "collectedAt" TIMESTAMP(3),
  "recordedByUserId" UUID,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "CodCollection_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CodCollection_amount_check" CHECK ("amountMinor" >= 0)
);
CREATE UNIQUE INDEX "CodCollection_orderId_key" ON "CodCollection"("orderId");
CREATE INDEX "CodCollection_status_collectedAt_idx" ON "CodCollection"("status","collectedAt");
ALTER TABLE "CodCollection" ADD CONSTRAINT "CodCollection_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CodCollection" ADD CONSTRAINT "CodCollection_recordedByUserId_fkey" FOREIGN KEY ("recordedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "SettlementBatch" (
  "id" UUID NOT NULL,
  "restaurantId" UUID NOT NULL,
  "periodFrom" TIMESTAMP(3) NOT NULL,
  "periodTo" TIMESTAMP(3) NOT NULL,
  "currency" TEXT NOT NULL,
  "status" "SettlementBatchStatus" NOT NULL DEFAULT 'DRAFT',
  "grossMinor" INTEGER NOT NULL,
  "platformFeeMinor" INTEGER NOT NULL,
  "refundsMinor" INTEGER NOT NULL,
  "codCollectedMinor" INTEGER NOT NULL,
  "netPayableMinor" INTEGER NOT NULL,
  "externalPayoutReference" TEXT,
  "createdByUserId" UUID NOT NULL,
  "approvedByUserId" UUID,
  "approvedAt" TIMESTAMP(3),
  "paidAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "journalId" UUID,
  CONSTRAINT "SettlementBatch_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SettlementBatch_amounts_check" CHECK ("grossMinor" >= 0 AND "platformFeeMinor" >= 0 AND "refundsMinor" >= 0 AND "codCollectedMinor" >= 0 AND "netPayableMinor" >= 0)
);
CREATE UNIQUE INDEX "SettlementBatch_period_key" ON "SettlementBatch"("restaurantId","periodFrom","periodTo");
CREATE UNIQUE INDEX "SettlementBatch_journalId_key" ON "SettlementBatch"("journalId");
CREATE INDEX "SettlementBatch_status_periodTo_idx" ON "SettlementBatch"("status","periodTo");
ALTER TABLE "SettlementBatch" ADD CONSTRAINT "SettlementBatch_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SettlementBatch" ADD CONSTRAINT "SettlementBatch_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SettlementBatch" ADD CONSTRAINT "SettlementBatch_approvedByUserId_fkey" FOREIGN KEY ("approvedByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SettlementBatch" ADD CONSTRAINT "SettlementBatch_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "AccountingJournal"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "SettlementBatchLine" (
  "id" UUID NOT NULL,
  "batchId" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "grossMinor" INTEGER NOT NULL,
  "platformFeeMinor" INTEGER NOT NULL,
  "refundMinor" INTEGER NOT NULL,
  "codCollectedMinor" INTEGER NOT NULL,
  "netPayableMinor" INTEGER NOT NULL,
  "sourceJournalId" UUID,
  CONSTRAINT "SettlementBatchLine_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SettlementBatchLine_amounts_check" CHECK ("grossMinor" >= 0 AND "platformFeeMinor" >= 0 AND "refundMinor" >= 0 AND "codCollectedMinor" >= 0 AND "netPayableMinor" >= 0)
);
CREATE UNIQUE INDEX "SettlementBatchLine_batch_order_key" ON "SettlementBatchLine"("batchId","orderId");
CREATE INDEX "SettlementBatchLine_orderId_idx" ON "SettlementBatchLine"("orderId");
ALTER TABLE "SettlementBatchLine" ADD CONSTRAINT "SettlementBatchLine_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "SettlementBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SettlementBatchLine" ADD CONSTRAINT "SettlementBatchLine_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE OR REPLACE FUNCTION prevent_accounting_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'Accounting journal history is immutable';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER "AccountingJournal_immutable" BEFORE UPDATE OR DELETE ON "AccountingJournal" FOR EACH ROW EXECUTE FUNCTION prevent_accounting_mutation();
CREATE TRIGGER "AccountingJournalLine_immutable" BEFORE UPDATE OR DELETE ON "AccountingJournalLine" FOR EACH ROW EXECUTE FUNCTION prevent_accounting_mutation();

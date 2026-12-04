ALTER TABLE "DeliveryPartnerApplication"
  ADD COLUMN "bankAccountName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "bankAccountNumber" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "bankIfsc" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "bankName" TEXT NOT NULL DEFAULT '';

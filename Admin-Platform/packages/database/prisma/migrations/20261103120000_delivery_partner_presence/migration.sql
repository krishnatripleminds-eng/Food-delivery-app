ALTER TABLE "DeliveryPartnerApplication"
  ADD COLUMN "isOnline" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN "lastSeenAt" TIMESTAMP(3);

CREATE INDEX "DeliveryPartnerApplication_isOnline_lastSeenAt_idx"
  ON "DeliveryPartnerApplication"("isOnline", "lastSeenAt");

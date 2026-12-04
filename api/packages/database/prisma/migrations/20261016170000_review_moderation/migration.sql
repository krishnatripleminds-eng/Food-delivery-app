ALTER TABLE "OrderReview" ADD COLUMN "moderationStatus" TEXT NOT NULL DEFAULT 'VISIBLE';
ALTER TABLE "OrderReview" ADD COLUMN "moderationReason" TEXT;
ALTER TABLE "OrderReview" ADD COLUMN "moderatedBy" UUID;
ALTER TABLE "OrderReview" ADD COLUMN "moderatedAt" TIMESTAMP(3);
CREATE INDEX "OrderReview_moderationStatus_createdAt_idx" ON "OrderReview"("moderationStatus", "createdAt");

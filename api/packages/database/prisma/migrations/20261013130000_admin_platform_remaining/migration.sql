ALTER TABLE "PlatformOffer" ADD COLUMN "published" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PlatformOffer" ADD COLUMN "displayPriority" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "PlatformOffer" ADD COLUMN "bannerText" TEXT;
ALTER TABLE "PlatformOffer" ADD COLUMN "couponCode" TEXT;

CREATE TABLE "PlatformContentItem" (
  "id" UUID NOT NULL,
  "kind" TEXT NOT NULL,
  "sectionKey" TEXT,
  "title" TEXT,
  "label" TEXT,
  "body" TEXT,
  "destination" TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "visible" BOOLEAN NOT NULL DEFAULT true,
  "published" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlatformContentItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PlatformContentItem_kind_published_displayOrder_idx" ON "PlatformContentItem"("kind", "published", "displayOrder");

CREATE TABLE "PlatformFeeRule" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "amountMinor" INTEGER,
  "rateBasisPoints" INTEGER,
  "applicability" TEXT NOT NULL DEFAULT 'ALL',
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3),
  "priority" INTEGER NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlatformFeeRule_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PlatformFeeRule_active_startsAt_endsAt_priority_idx" ON "PlatformFeeRule"("active", "startsAt", "endsAt", "priority");

CREATE TABLE "PlatformTaxRule" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "rateBasisPoints" INTEGER,
  "amountMinor" INTEGER,
  "applicability" TEXT NOT NULL DEFAULT 'SUBTOTAL_AFTER_DISCOUNT',
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3),
  "priority" INTEGER NOT NULL DEFAULT 0,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlatformTaxRule_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PlatformTaxRule_active_startsAt_endsAt_priority_idx" ON "PlatformTaxRule"("active", "startsAt", "endsAt", "priority");

INSERT INTO "PlatformFeeRule" ("id","name","kind","amountMinor","applicability","startsAt","active") VALUES ('00000000-0000-0000-0000-000000000101','Default platform fee','FIXED',2000,'ALL','2020-01-01T00:00:00Z',true);
INSERT INTO "PlatformTaxRule" ("id","name","kind","rateBasisPoints","applicability","startsAt","active") VALUES ('00000000-0000-0000-0000-000000000102','Default food tax','PERCENT',500,'SUBTOTAL_AFTER_DISCOUNT','2020-01-01T00:00:00Z',true);

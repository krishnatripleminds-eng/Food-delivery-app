CREATE TABLE "PlatformConfiguration" (
  "id" UUID NOT NULL,
  "platformName" TEXT NOT NULL DEFAULT 'Mealora',
  "defaultCurrency" TEXT NOT NULL DEFAULT 'INR',
  "serviceRadiusKm" INTEGER NOT NULL DEFAULT 12,
  "discoveryEnabled" BOOLEAN NOT NULL DEFAULT true,
  "updatedByUserId" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlatformConfiguration_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlatformConfiguration_singleton_key" ON "PlatformConfiguration"((true));
ALTER TABLE "PlatformConfiguration" ADD CONSTRAINT "PlatformConfiguration_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "PlatformCategory" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "classification" TEXT NOT NULL,
  "description" TEXT,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlatformCategory_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PlatformCategory_name_classification_key" ON "PlatformCategory"("name", "classification");
CREATE INDEX "PlatformCategory_active_displayOrder_idx" ON "PlatformCategory"("active", "displayOrder");

CREATE TABLE "ServiceZone" (
  "id" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "radiusKm" INTEGER NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceZone_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ServiceZone_name_key" ON "ServiceZone"("name");

CREATE TABLE "PlatformOffer" (
  "id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "discountMinor" INTEGER,
  "discountPercent" INTEGER,
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PlatformOffer_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "PlatformOffer_active_startsAt_endsAt_idx" ON "PlatformOffer"("active", "startsAt", "endsAt");

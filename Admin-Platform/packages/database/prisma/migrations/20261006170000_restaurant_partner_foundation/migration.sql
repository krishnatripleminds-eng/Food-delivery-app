CREATE TYPE "RestaurantBusinessType" AS ENUM ('RESTAURANT', 'HOTEL');
CREATE TYPE "RestaurantApprovalStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED');
CREATE TYPE "RestaurantPublicationStatus" AS ENUM ('UNPUBLISHED', 'PUBLISHED', 'UNPUBLISHED_BY_PARTNER', 'UNPUBLISHED_BY_PLATFORM');
CREATE TYPE "RestaurantOperationalStatus" AS ENUM ('OPEN', 'CLOSED', 'PAUSED', 'TEMPORARILY_UNAVAILABLE');
CREATE TYPE "MenuPublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED');
CREATE TYPE "MenuItemAvailability" AS ENUM ('AVAILABLE', 'UNAVAILABLE');
CREATE TYPE "DietaryType" AS ENUM ('VEG', 'NON_VEG', 'VEGAN', 'EGG', 'OTHER');

CREATE TABLE "Merchant" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "displayName" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Merchant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Restaurant" (
  "id" UUID NOT NULL,
  "merchantId" UUID NOT NULL,
  "businessType" "RestaurantBusinessType" NOT NULL,
  "displayName" TEXT NOT NULL,
  "description" TEXT,
  "slug" TEXT NOT NULL,
  "logoUrl" TEXT,
  "coverImageUrl" TEXT,
  "cuisines" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "publicPhone" TEXT,
  "businessHours" JSONB,
  "minimumOrderMinor" INTEGER NOT NULL DEFAULT 0,
  "deliveryEtaMin" INTEGER,
  "deliveryEtaMax" INTEGER,
  "deliveryFeeMinor" INTEGER NOT NULL DEFAULT 0,
  "approvalStatus" "RestaurantApprovalStatus" NOT NULL DEFAULT 'DRAFT',
  "publicationStatus" "RestaurantPublicationStatus" NOT NULL DEFAULT 'UNPUBLISHED',
  "operationalStatus" "RestaurantOperationalStatus" NOT NULL DEFAULT 'CLOSED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Restaurant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "RestaurantLocation" (
  "id" UUID NOT NULL,
  "restaurantId" UUID NOT NULL,
  "label" TEXT,
  "addressLine1" TEXT NOT NULL,
  "addressLine2" TEXT,
  "locality" TEXT,
  "city" TEXT NOT NULL,
  "region" TEXT NOT NULL,
  "postalCode" TEXT NOT NULL,
  "countryCode" TEXT NOT NULL,
  "latitude" DECIMAL(9,6),
  "longitude" DECIMAL(9,6),
  "placeId" TEXT,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RestaurantLocation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Menu" (
  "id" UUID NOT NULL,
  "restaurantId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Menu_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MenuCategory" (
  "id" UUID NOT NULL,
  "menuId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "publicationStatus" "MenuPublicationStatus" NOT NULL DEFAULT 'DRAFT',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MenuCategory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MenuItem" (
  "id" UUID NOT NULL,
  "categoryId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "description" TEXT,
  "imageUrl" TEXT,
  "priceMinor" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "dietaryType" "DietaryType" NOT NULL,
  "customizationOptions" JSONB,
  "availability" "MenuItemAvailability" NOT NULL DEFAULT 'AVAILABLE',
  "publicationStatus" "MenuPublicationStatus" NOT NULL DEFAULT 'DRAFT',
  "displayOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "MenuItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PartnerAuditEvent" (
  "id" UUID NOT NULL,
  "restaurantId" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "eventType" TEXT NOT NULL,
  "entityType" TEXT NOT NULL,
  "entityId" TEXT NOT NULL,
  "changes" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PartnerAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Merchant_userId_key" ON "Merchant"("userId");
CREATE UNIQUE INDEX "Restaurant_slug_key" ON "Restaurant"("slug");
CREATE INDEX "Restaurant_merchantId_idx" ON "Restaurant"("merchantId");
CREATE INDEX "Restaurant_approvalStatus_publicationStatus_idx" ON "Restaurant"("approvalStatus", "publicationStatus");
CREATE INDEX "RestaurantLocation_restaurantId_isPrimary_idx" ON "RestaurantLocation"("restaurantId", "isPrimary");
CREATE INDEX "RestaurantLocation_city_region_countryCode_idx" ON "RestaurantLocation"("city", "region", "countryCode");
CREATE UNIQUE INDEX "Menu_restaurantId_key" ON "Menu"("restaurantId");
CREATE INDEX "MenuCategory_menuId_displayOrder_idx" ON "MenuCategory"("menuId", "displayOrder");
CREATE INDEX "MenuItem_categoryId_displayOrder_idx" ON "MenuItem"("categoryId", "displayOrder");
CREATE INDEX "MenuItem_publicationStatus_availability_idx" ON "MenuItem"("publicationStatus", "availability");
CREATE INDEX "PartnerAuditEvent_restaurantId_createdAt_idx" ON "PartnerAuditEvent"("restaurantId", "createdAt");
CREATE INDEX "PartnerAuditEvent_actorUserId_createdAt_idx" ON "PartnerAuditEvent"("actorUserId", "createdAt");

ALTER TABLE "Merchant" ADD CONSTRAINT "Merchant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Restaurant" ADD CONSTRAINT "Restaurant_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "Merchant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "RestaurantLocation" ADD CONSTRAINT "RestaurantLocation_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Menu" ADD CONSTRAINT "Menu_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MenuCategory" ADD CONSTRAINT "MenuCategory_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "Menu"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MenuItem" ADD CONSTRAINT "MenuItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "MenuCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PartnerAuditEvent" ADD CONSTRAINT "PartnerAuditEvent_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PartnerAuditEvent" ADD CONSTRAINT "PartnerAuditEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

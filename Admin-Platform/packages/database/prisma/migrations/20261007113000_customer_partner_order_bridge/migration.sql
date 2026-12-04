CREATE TYPE "RestaurantOrderStatus" AS ENUM ('PLACED', 'ACCEPTED', 'PREPARING', 'READY_FOR_PICKUP', 'REJECTED', 'CANCELLED');
CREATE TYPE "OrderPaymentState" AS ENUM ('PENDING', 'NOT_REQUIRED');

CREATE TABLE "Order" (
  "id" UUID NOT NULL,
  "orderNumber" TEXT NOT NULL,
  "idempotencyKey" TEXT NOT NULL,
  "customerId" UUID NOT NULL,
  "restaurantId" UUID NOT NULL,
  "restaurantNameSnapshot" TEXT NOT NULL,
  "restaurantSlugSnapshot" TEXT NOT NULL,
  "restaurantBusinessType" "RestaurantBusinessType" NOT NULL,
  "restaurantAreaSnapshot" TEXT,
  "status" "RestaurantOrderStatus" NOT NULL DEFAULT 'PLACED',
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "subtotalMinor" INTEGER NOT NULL,
  "discountMinor" INTEGER NOT NULL DEFAULT 0,
  "deliveryFeeMinor" INTEGER NOT NULL,
  "platformFeeMinor" INTEGER NOT NULL,
  "taxMinor" INTEGER NOT NULL,
  "totalMinor" INTEGER NOT NULL,
  "paymentMethod" TEXT NOT NULL,
  "paymentState" "OrderPaymentState" NOT NULL,
  "deliveryInstructions" TEXT,
  "estimatedDeliveryMin" INTEGER,
  "estimatedDeliveryMax" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderItem" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "menuItemId" UUID,
  "nameSnapshot" TEXT NOT NULL,
  "imageUrlSnapshot" TEXT,
  "dietaryTypeSnapshot" "DietaryType" NOT NULL,
  "basePriceMinor" INTEGER NOT NULL,
  "customizationTotalMinor" INTEGER NOT NULL,
  "unitPriceMinor" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL,
  "lineTotalMinor" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderItemCustomizationSnapshot" (
  "id" UUID NOT NULL,
  "orderItemId" UUID NOT NULL,
  "groupIdSnapshot" TEXT NOT NULL,
  "groupNameSnapshot" TEXT NOT NULL,
  "optionIdSnapshot" TEXT NOT NULL,
  "optionNameSnapshot" TEXT NOT NULL,
  "priceDeltaMinor" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderItemCustomizationSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderAddressSnapshot" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "sourceAddressId" UUID,
  "label" TEXT NOT NULL,
  "recipientName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "addressLine1" TEXT NOT NULL,
  "addressLine2" TEXT,
  "landmark" TEXT,
  "locality" TEXT,
  "city" TEXT NOT NULL,
  "district" TEXT,
  "state" TEXT NOT NULL,
  "postalCode" TEXT NOT NULL,
  "countryCode" TEXT NOT NULL,
  "latitude" DECIMAL(9,6),
  "longitude" DECIMAL(9,6),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderAddressSnapshot_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "OrderStatusEvent" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "actorUserId" UUID,
  "eventType" TEXT NOT NULL,
  "fromStatus" "RestaurantOrderStatus",
  "toStatus" "RestaurantOrderStatus" NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "OrderStatusEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");
CREATE UNIQUE INDEX "Order_customerId_idempotencyKey_key" ON "Order"("customerId", "idempotencyKey");
CREATE INDEX "Order_customerId_createdAt_idx" ON "Order"("customerId", "createdAt");
CREATE INDEX "Order_restaurantId_status_createdAt_idx" ON "Order"("restaurantId", "status", "createdAt");
CREATE INDEX "OrderItem_orderId_idx" ON "OrderItem"("orderId");
CREATE INDEX "OrderItem_menuItemId_idx" ON "OrderItem"("menuItemId");
CREATE INDEX "OrderItemCustomizationSnapshot_orderItemId_idx" ON "OrderItemCustomizationSnapshot"("orderItemId");
CREATE UNIQUE INDEX "OrderAddressSnapshot_orderId_key" ON "OrderAddressSnapshot"("orderId");
CREATE INDEX "OrderAddressSnapshot_sourceAddressId_idx" ON "OrderAddressSnapshot"("sourceAddressId");
CREATE INDEX "OrderStatusEvent_orderId_createdAt_idx" ON "OrderStatusEvent"("orderId", "createdAt");
CREATE INDEX "OrderStatusEvent_actorUserId_createdAt_idx" ON "OrderStatusEvent"("actorUserId", "createdAt");

ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Order" ADD CONSTRAINT "Order_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_menuItemId_fkey" FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "OrderItemCustomizationSnapshot" ADD CONSTRAINT "OrderItemCustomizationSnapshot_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderAddressSnapshot" ADD CONSTRAINT "OrderAddressSnapshot_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderStatusEvent" ADD CONSTRAINT "OrderStatusEvent_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "OrderStatusEvent" ADD CONSTRAINT "OrderStatusEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

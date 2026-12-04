CREATE TABLE "OrderReview" (
    "id" UUID NOT NULL,
    "orderId" UUID NOT NULL,
    "customerId" UUID NOT NULL,
    "restaurantId" UUID NOT NULL,
    "deliveryPartnerId" UUID,
    "restaurantRating" INTEGER NOT NULL,
    "deliveryRating" INTEGER,
    "comment" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "OrderReview_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "OrderReview_restaurantRating_check" CHECK ("restaurantRating" BETWEEN 1 AND 5),
    CONSTRAINT "OrderReview_deliveryRating_check" CHECK ("deliveryRating" IS NULL OR "deliveryRating" BETWEEN 1 AND 5)
);
CREATE UNIQUE INDEX "OrderReview_orderId_key" ON "OrderReview"("orderId");
CREATE UNIQUE INDEX "OrderReview_orderId_customerId_key" ON "OrderReview"("orderId", "customerId");
CREATE INDEX "OrderReview_restaurantId_createdAt_idx" ON "OrderReview"("restaurantId", "createdAt");
CREATE INDEX "OrderReview_deliveryPartnerId_createdAt_idx" ON "OrderReview"("deliveryPartnerId", "createdAt");
ALTER TABLE "OrderReview" ADD CONSTRAINT "OrderReview_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderReview" ADD CONSTRAINT "OrderReview_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderReview" ADD CONSTRAINT "OrderReview_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "OrderReview" ADD CONSTRAINT "OrderReview_deliveryPartnerId_fkey" FOREIGN KEY ("deliveryPartnerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

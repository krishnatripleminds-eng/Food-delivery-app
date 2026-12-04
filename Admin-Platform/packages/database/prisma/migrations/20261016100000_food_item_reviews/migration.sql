CREATE TABLE "OrderItemReview" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "orderItemId" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "menuItemId" UUID,
  "itemName" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "comment" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OrderItemReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OrderItemReview_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OrderItemReview_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OrderItemReview_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "OrderItemReview_orderItemId_customerId_key" ON "OrderItemReview"("orderItemId", "customerId");
CREATE INDEX "OrderItemReview_menuItemId_createdAt_idx" ON "OrderItemReview"("menuItemId", "createdAt");

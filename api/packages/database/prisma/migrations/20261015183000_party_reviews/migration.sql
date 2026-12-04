CREATE TABLE "OrderPartyReview" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "authorUserId" UUID NOT NULL,
  "subjectUserId" UUID NOT NULL,
  "authorRole" TEXT NOT NULL,
  "rating" INTEGER NOT NULL,
  "comment" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "OrderPartyReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "OrderPartyReview_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OrderPartyReview_authorUserId_fkey" FOREIGN KEY ("authorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "OrderPartyReview_subjectUserId_fkey" FOREIGN KEY ("subjectUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "OrderPartyReview_orderId_authorUserId_key" ON "OrderPartyReview"("orderId", "authorUserId");
CREATE INDEX "OrderPartyReview_subjectUserId_createdAt_idx" ON "OrderPartyReview"("subjectUserId", "createdAt");

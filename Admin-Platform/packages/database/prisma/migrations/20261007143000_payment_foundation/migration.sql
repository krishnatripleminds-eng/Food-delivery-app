ALTER TYPE "OrderPaymentState" ADD VALUE IF NOT EXISTS 'CREATED';
ALTER TYPE "OrderPaymentState" ADD VALUE IF NOT EXISTS 'AUTHORIZED';
ALTER TYPE "OrderPaymentState" ADD VALUE IF NOT EXISTS 'CAPTURED';
ALTER TYPE "OrderPaymentState" ADD VALUE IF NOT EXISTS 'FAILED';
ALTER TYPE "OrderPaymentState" ADD VALUE IF NOT EXISTS 'CANCELLED';
ALTER TYPE "OrderPaymentState" ADD VALUE IF NOT EXISTS 'REFUNDED';

CREATE TYPE "PaymentStatus" AS ENUM (
  'CREATED',
  'PENDING',
  'AUTHORIZED',
  'CAPTURED',
  'FAILED',
  'CANCELLED',
  'REFUNDED'
);

CREATE TABLE "Payment" (
  "id" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "customerId" UUID NOT NULL,
  "provider" TEXT NOT NULL,
  "paymentMethod" TEXT NOT NULL,
  "amountMinor" INTEGER NOT NULL,
  "currency" TEXT NOT NULL,
  "status" "PaymentStatus" NOT NULL DEFAULT 'CREATED',
  "providerReference" TEXT,
  "idempotencyKey" TEXT NOT NULL,
  "failureCode" TEXT,
  "failureMessage" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentWebhookEvent" (
  "id" UUID NOT NULL,
  "paymentId" UUID NOT NULL,
  "provider" TEXT NOT NULL,
  "providerEventId" TEXT NOT NULL,
  "eventType" TEXT NOT NULL,
  "payloadHash" TEXT NOT NULL,
  "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentWebhookEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PaymentAuditEvent" (
  "id" UUID NOT NULL,
  "paymentId" UUID NOT NULL,
  "actorUserId" UUID,
  "eventType" TEXT NOT NULL,
  "fromStatus" "PaymentStatus",
  "toStatus" "PaymentStatus" NOT NULL,
  "providerEventId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PaymentAuditEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Payment_customerId_idempotencyKey_key" ON "Payment"("customerId", "idempotencyKey");
CREATE UNIQUE INDEX "Payment_provider_providerReference_key" ON "Payment"("provider", "providerReference");
CREATE INDEX "Payment_orderId_createdAt_idx" ON "Payment"("orderId", "createdAt");
CREATE INDEX "Payment_customerId_status_createdAt_idx" ON "Payment"("customerId", "status", "createdAt");
CREATE UNIQUE INDEX "PaymentWebhookEvent_provider_providerEventId_key" ON "PaymentWebhookEvent"("provider", "providerEventId");
CREATE INDEX "PaymentWebhookEvent_paymentId_processedAt_idx" ON "PaymentWebhookEvent"("paymentId", "processedAt");
CREATE INDEX "PaymentAuditEvent_paymentId_createdAt_idx" ON "PaymentAuditEvent"("paymentId", "createdAt");
CREATE INDEX "PaymentAuditEvent_actorUserId_createdAt_idx" ON "PaymentAuditEvent"("actorUserId", "createdAt");

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentWebhookEvent" ADD CONSTRAINT "PaymentWebhookEvent_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentAuditEvent" ADD CONSTRAINT "PaymentAuditEvent_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PaymentAuditEvent" ADD CONSTRAINT "PaymentAuditEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Payment" ADD CONSTRAINT "Payment_amountMinor_positive" CHECK ("amountMinor" > 0);

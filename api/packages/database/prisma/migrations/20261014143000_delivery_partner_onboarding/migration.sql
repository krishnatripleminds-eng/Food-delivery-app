CREATE TYPE "DeliveryPartnerApprovalStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'REJECTED');

CREATE TABLE "DeliveryPartnerApplication" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "fullName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "city" TEXT NOT NULL,
  "vehicleType" TEXT NOT NULL,
  "vehicleNumber" TEXT NOT NULL,
  "licenceNumber" TEXT NOT NULL,
  "emergencyContact" TEXT NOT NULL,
  "approvalStatus" "DeliveryPartnerApprovalStatus" NOT NULL DEFAULT 'DRAFT',
  "submittedAt" TIMESTAMP(3),
  "reviewedAt" TIMESTAMP(3),
  "reviewedByUserId" UUID,
  "rejectionReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeliveryPartnerApplication_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DeliveryPartnerApplication_userId_key" ON "DeliveryPartnerApplication"("userId");
CREATE INDEX "DeliveryPartnerApplication_approvalStatus_submittedAt_idx" ON "DeliveryPartnerApplication"("approvalStatus", "submittedAt");
ALTER TABLE "DeliveryPartnerApplication" ADD CONSTRAINT "DeliveryPartnerApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

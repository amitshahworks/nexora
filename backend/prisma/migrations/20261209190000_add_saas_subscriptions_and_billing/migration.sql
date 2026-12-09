-- CreateEnum
CREATE TYPE "OrganizationCreationSource" AS ENUM ('LEGACY', 'SUPER_ADMIN', 'SELF_SERVE_OTP', 'SELF_SERVE_GOOGLE');

-- CreateEnum
CREATE TYPE "SubscriptionManagementType" AS ENUM ('LEGACY_MANAGED', 'SUPER_ADMIN_MANAGED', 'SELF_SERVE');

-- CreateEnum
CREATE TYPE "SubscriptionStatus" AS ENUM ('FREE', 'PENDING_PAYMENT', 'ACTIVE', 'EXPIRED', 'CANCELLED', 'COMPLIMENTARY');

-- CreateEnum
CREATE TYPE "SubscriptionPaymentStatus" AS ENUM ('CREATED', 'CAPTURED', 'FAILED', 'REFUNDED');

-- CreateEnum
CREATE TYPE "SubscriptionPaymentMode" AS ENUM ('TEST', 'LIVE');

-- AlterTable
ALTER TABLE "Organization"
ADD COLUMN "creationSource" "OrganizationCreationSource" NOT NULL DEFAULT 'LEGACY',
ADD COLUMN "subscriptionManagement" "SubscriptionManagementType" NOT NULL DEFAULT 'LEGACY_MANAGED',
ADD COLUMN "subscriptionStatus" "SubscriptionStatus" NOT NULL DEFAULT 'FREE',
ADD COLUMN "currentPeriodStart" TIMESTAMP(3),
ADD COLUMN "currentPeriodEnd" TIMESTAMP(3),
ADD COLUMN "complimentaryExpiresAt" TIMESTAMP(3),
ADD COLUMN "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "cancelledAt" TIMESTAMP(3),
ADD COLUMN "customMaxLeads" INTEGER,
ADD COLUMN "customMaxUsers" INTEGER,
ADD COLUMN "customFeatures" JSONB;

-- Preserve active subscription status for existing non-FREE legacy organizations
UPDATE "Organization"
SET "subscriptionStatus" = 'ACTIVE'
WHERE "plan" IN ('PRO', 'ENTERPRISE');

-- CreateTable
CREATE TABLE "SubscriptionPayment" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "initiatedById" TEXT,
    "plan" "Plan" NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "billingPeriodMonths" INTEGER NOT NULL DEFAULT 1,
    "status" "SubscriptionPaymentStatus" NOT NULL DEFAULT 'CREATED',
    "mode" "SubscriptionPaymentMode" NOT NULL DEFAULT 'TEST',
    "gateway" TEXT NOT NULL DEFAULT 'RAZORPAY',
    "gatewayOrderId" TEXT NOT NULL,
    "gatewayPaymentId" TEXT,
    "gatewaySignature" TEXT,
    "receiptNumber" TEXT NOT NULL,
    "failureReason" TEXT,
    "periodStart" TIMESTAMP(3),
    "periodEnd" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SubscriptionPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionAuditLog" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "changedById" TEXT,
    "action" TEXT NOT NULL,
    "previousPlan" "Plan",
    "newPlan" "Plan",
    "previousStatus" "SubscriptionStatus",
    "newStatus" "SubscriptionStatus",
    "reason" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriptionAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionWebhookEvent" (
    "id" TEXT NOT NULL,
    "gateway" TEXT NOT NULL DEFAULT 'RAZORPAY',
    "eventId" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "gatewayOrderId" TEXT,
    "gatewayPaymentId" TEXT,
    "signature" TEXT,
    "payload" JSONB NOT NULL,
    "processedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubscriptionWebhookEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPayment_gatewayOrderId_key" ON "SubscriptionPayment"("gatewayOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPayment_gatewayPaymentId_key" ON "SubscriptionPayment"("gatewayPaymentId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionPayment_receiptNumber_key" ON "SubscriptionPayment"("receiptNumber");

-- CreateIndex
CREATE INDEX "SubscriptionPayment_organizationId_createdAt_idx" ON "SubscriptionPayment"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "SubscriptionPayment_organizationId_status_idx" ON "SubscriptionPayment"("organizationId", "status");

-- CreateIndex
CREATE INDEX "SubscriptionAuditLog_organizationId_createdAt_idx" ON "SubscriptionAuditLog"("organizationId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionWebhookEvent_eventId_key" ON "SubscriptionWebhookEvent"("eventId");

-- CreateIndex
CREATE INDEX "SubscriptionWebhookEvent_gatewayOrderId_idx" ON "SubscriptionWebhookEvent"("gatewayOrderId");

-- AddForeignKey
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_initiatedById_fkey" FOREIGN KEY ("initiatedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionAuditLog" ADD CONSTRAINT "SubscriptionAuditLog_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionAuditLog" ADD CONSTRAINT "SubscriptionAuditLog_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

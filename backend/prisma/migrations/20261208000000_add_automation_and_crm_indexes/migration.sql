-- AlterEnum
ALTER TYPE "ActivityType" ADD VALUE 'UPDATED';

-- CreateEnum
CREATE TYPE "AutomationTrigger" AS ENUM ('LEAD_CREATED', 'LEAD_ASSIGNED', 'LEAD_STAGE_CHANGED', 'LEAD_STATUS_CHANGED', 'FOLLOWUP_CREATED', 'FOLLOWUP_DUE', 'FOLLOWUP_OVERDUE', 'DOCUMENT_UPLOADED', 'ADMISSION_COMPLETED');

-- CreateEnum
CREATE TYPE "AutomationActionType" AS ENUM ('SEND_WHATSAPP_TEMPLATE');

-- CreateEnum
CREATE TYPE "AutomationExecutionStatus" AS ENUM ('PROCESSING', 'COMPLETED', 'SKIPPED', 'FAILED');

-- CreateTable
CREATE TABLE "AutomationRule" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "templateId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "trigger" "AutomationTrigger" NOT NULL,
    "actionType" "AutomationActionType" NOT NULL DEFAULT 'SEND_WHATSAPP_TEMPLATE',
    "actionConfig" JSONB,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomationRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AutomationExecution" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "automationRuleId" TEXT NOT NULL,
    "leadId" TEXT,
    "communicationLogId" TEXT,
    "trigger" "AutomationTrigger" NOT NULL,
    "status" "AutomationExecutionStatus" NOT NULL DEFAULT 'PROCESSING',
    "input" JSONB,
    "output" JSONB,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AutomationExecution_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Lead_organizationId_idx" ON "Lead"("organizationId");

-- CreateIndex
CREATE INDEX "Lead_organizationId_assignedToId_idx" ON "Lead"("organizationId", "assignedToId");

-- CreateIndex
CREATE INDEX "Lead_organizationId_status_idx" ON "Lead"("organizationId", "status");

-- CreateIndex
CREATE INDEX "Lead_organizationId_stage_idx" ON "Lead"("organizationId", "stage");

-- CreateIndex
CREATE INDEX "Lead_organizationId_createdAt_idx" ON "Lead"("organizationId", "createdAt");

-- CreateIndex
CREATE INDEX "LeadActivity_organizationId_leadId_createdAt_idx" ON "LeadActivity"("organizationId", "leadId", "createdAt");

-- CreateIndex
CREATE INDEX "LeadNote_organizationId_leadId_createdAt_idx" ON "LeadNote"("organizationId", "leadId", "createdAt");

-- CreateIndex
CREATE INDEX "FollowUp_organizationId_status_dueDate_idx" ON "FollowUp"("organizationId", "status", "dueDate");

-- CreateIndex
CREATE INDEX "FollowUp_organizationId_leadId_dueDate_idx" ON "FollowUp"("organizationId", "leadId", "dueDate");

-- CreateIndex
CREATE INDEX "Notification_organizationId_userId_isRead_createdAt_idx" ON "Notification"("organizationId", "userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "LeadDocument_organizationId_leadId_createdAt_idx" ON "LeadDocument"("organizationId", "leadId", "createdAt");

-- CreateIndex
CREATE INDEX "AutomationRule_organizationId_idx" ON "AutomationRule"("organizationId");

-- CreateIndex
CREATE INDEX "AutomationRule_organizationId_trigger_isActive_idx" ON "AutomationRule"("organizationId", "trigger", "isActive");

-- CreateIndex
CREATE INDEX "AutomationRule_organizationId_actionType_isActive_idx" ON "AutomationRule"("organizationId", "actionType", "isActive");

-- CreateIndex
CREATE INDEX "AutomationRule_templateId_idx" ON "AutomationRule"("templateId");

-- CreateIndex
CREATE INDEX "AutomationRule_createdById_idx" ON "AutomationRule"("createdById");

-- CreateIndex
CREATE UNIQUE INDEX "AutomationRule_organizationId_name_key" ON "AutomationRule"("organizationId", "name");

-- CreateIndex
CREATE INDEX "AutomationExecution_organizationId_idx" ON "AutomationExecution"("organizationId");

-- CreateIndex
CREATE INDEX "AutomationExecution_automationRuleId_idx" ON "AutomationExecution"("automationRuleId");

-- CreateIndex
CREATE INDEX "AutomationExecution_leadId_idx" ON "AutomationExecution"("leadId");

-- CreateIndex
CREATE INDEX "AutomationExecution_communicationLogId_idx" ON "AutomationExecution"("communicationLogId");

-- CreateIndex
CREATE INDEX "AutomationExecution_organizationId_status_createdAt_idx" ON "AutomationExecution"("organizationId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AutomationExecution_organizationId_trigger_createdAt_idx" ON "AutomationExecution"("organizationId", "trigger", "createdAt");

-- AddForeignKey
ALTER TABLE "AutomationRule" ADD CONSTRAINT "AutomationRule_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationRule" ADD CONSTRAINT "AutomationRule_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationRule" ADD CONSTRAINT "AutomationRule_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "MessageTemplate"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationExecution" ADD CONSTRAINT "AutomationExecution_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationExecution" ADD CONSTRAINT "AutomationExecution_automationRuleId_fkey" FOREIGN KEY ("automationRuleId") REFERENCES "AutomationRule"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationExecution" ADD CONSTRAINT "AutomationExecution_leadId_fkey" FOREIGN KEY ("leadId") REFERENCES "Lead"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AutomationExecution" ADD CONSTRAINT "AutomationExecution_communicationLogId_fkey" FOREIGN KEY ("communicationLogId") REFERENCES "CommunicationLog"("id") ON DELETE SET NULL ON UPDATE CASCADE;

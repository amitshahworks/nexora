-- CreateEnum
CREATE TYPE "NotificationEntity" AS ENUM ('LEAD', 'FOLLOWUP', 'DOCUMENT', 'USER', 'DASHBOARD');

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "entityId" TEXT,
ADD COLUMN     "entityType" "NotificationType";

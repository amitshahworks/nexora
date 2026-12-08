import cron from "node-cron";
import { prisma } from "../config/prisma";
import { NotificationType, NotificationEntity } from "@prisma/client";
import { AutomationExecutor } from "../modules/automation/automation.executor";
import { AutomationEvent } from "../modules/automation/automation.events";

const automationExecutor = new AutomationExecutor();

export const startFollowupDueScheduler = () => {
  console.log("Followup Due scheduler started.");

  cron.schedule("*/5 * * * *", async () => {
    try {
      const dueFollowUps = await prisma.followUp.findMany({
        where: {
          status: "PENDING",
          notificationSent: false,
          dueDate: {
            lte: new Date(),
          },
          organization: {
            isActive: true,
          },
        },
        include: {
          lead: {
            select: {
              id: true,
              name: true,
              assignedToId: true,
            },
          },
        },
        take: 100,
      });

      let createdCount = 0;

      for (const followUp of dueFollowUps) {
        const claimed = await prisma.followUp.updateMany({
          where: {
            id: followUp.id,
            notificationSent: false,
          },
          data: {
            notificationSent: true,
          },
        });

        if (claimed.count === 0) {
          continue;
        }

        const recipientUserId =
          followUp.lead.assignedToId ?? followUp.userId;

        await prisma.notification.create({
          data: {
            organizationId: followUp.organizationId,
            userId: recipientUserId,
            title: "Follow Up Due",
            message: `Follow up due for ${followUp.lead.name}`,
            type: NotificationType.FOLLOWUP_DUE,
            entityType: NotificationEntity.FOLLOWUP,
            entityId: followUp.id,
          },
        });

        try {
          await automationExecutor.execute({
            event: AutomationEvent.FOLLOWUP_DUE,
            organizationId: followUp.organizationId,
            leadId: followUp.lead.id,
            triggeredByUserId: recipientUserId,
            dedupeKey: `followup-due:${followUp.id}`,
          });
        } catch (automationError) {
          console.error("FOLLOWUP_DUE automation failed", automationError);
        }

        createdCount++;
      }

      if (createdCount > 0) {
        console.log(`Created ${createdCount} followup due notifications`);
      }
    } catch (error) {
      console.error("Notification scheduler error:", error);
    }
  });
};

import cron from "node-cron";
import { prisma } from "../config/prisma";
import { NotificationEntity, NotificationType } from "@prisma/client";
import { AutomationExecutor } from "../modules/automation/automation.executor";
import { AutomationEvent } from "../modules/automation/automation.events";

const automationExecutor = new AutomationExecutor();

export const startOverdueScheduler = () => {
  console.log("Overdue scheduler started");

  cron.schedule("0 * * * *", async () => {
    try {
      const overdue = await prisma.followUp.findMany({
        where: {
          status: "PENDING",
          overdueReminderSent: false,
          dueDate: {
            lt: new Date(),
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

      for (const item of overdue) {
        const claimed = await prisma.followUp.updateMany({
          where: {
            id: item.id,
            overdueReminderSent: false,
          },
          data: {
            overdueReminderSent: true,
          },
        });

        if (claimed.count === 0) {
          continue;
        }

        const recipientUserId = item.lead.assignedToId ?? item.userId;

        await prisma.notification.create({
          data: {
            organizationId: item.organizationId,
            userId: recipientUserId,
            title: "Overdue Follow Up",
            message: `${item.lead.name} follow up is overdue.`,
            type: NotificationType.FOLLOWUP_DUE,
            entityType: NotificationEntity.FOLLOWUP,
            entityId: item.id,
          },
        });

        try {
          await automationExecutor.execute({
            event: AutomationEvent.FOLLOWUP_OVERDUE,
            organizationId: item.organizationId,
            leadId: item.lead.id,
            triggeredByUserId: recipientUserId,
            dedupeKey: `followup-overdue:${item.id}`,
          });
        } catch (automationError) {
          console.error("FOLLOWUP_OVERDUE automation failed", automationError);
        }
      }
    } catch (err) {
      console.error("Overdue scheduler error:", err);
    }
  });
};

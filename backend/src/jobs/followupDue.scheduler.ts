import cron from "node-cron";
import { prisma } from "../config/prisma";
import { NotificationType, NotificationEntity } from "@prisma/client";

export const startFollowupDueScheduler = () => {
  console.log("Followup Due scheduler started.");

  cron.schedule("*/5 * * * *", async () => {
    try {
      console.log("Checking due followups...");

      const dueFollowUps =
        await prisma.followUp.findMany({
          where: {
            status: "PENDING",
            notificationSent: false,
            dueDate: {
              lte: new Date(),
            },
          },

          include: {
            lead: true,
          },
        });

      for (const followUp of dueFollowUps) {
        await prisma.notification.create({
          data: {
            organizationId:
              followUp.organizationId,

            userId:
              followUp.userId,

            title:
              "Follow Up Due",

            message:
              `Follow up due for ${followUp.lead.name}`,

            type:
              NotificationType.FOLLOWUP_DUE,

            entityType:
              NotificationEntity.FOLLOWUP,

            entityId:
              followUp.id,
          },
        });

        await prisma.followUp.update({
          where: {
            id: followUp.id,
          },

          data: {
            notificationSent: true,
          },
        });
      }

      if (dueFollowUps.length > 0) {
        console.log(
          `Created ${dueFollowUps.length} followup due notifications`
        );
      }
    } catch (error) {
      console.error(
        "Notification scheduler error:",
        error
      );
    }
  });
};
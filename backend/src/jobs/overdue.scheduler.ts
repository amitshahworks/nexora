import cron from "node-cron";
import { prisma } from "../config/prisma";
import { NotificationType } from "@prisma/client";

export const startOverdueScheduler = () => {
  console.log("Overdue scheduler started");

  cron.schedule("0 * * * *", async () => {
    try {
      const overdue =
        await prisma.followUp.findMany({
          where: {
            status: "PENDING",
            overdueReminderSent: false,
            dueDate: {
              lt: new Date(),
            },
          },

          include: {
            lead: true,
          },
        });

      for (const item of overdue) {
        await prisma.notification.create({
          data: {
            organizationId:
              item.organizationId,

            userId:
              item.userId,

            title:
              "Overdue Follow Up",

            message:
              `${item.lead.name} follow up is overdue.`,

            type:
              NotificationType.FOLLOWUP_DUE,
          },
        });

        await prisma.followUp.update({
          where: {
            id: item.id,
          },

          data: {
            overdueReminderSent: true,
          },
        });
      }
    } catch (err) {
      console.error(err);
    }
  });
};
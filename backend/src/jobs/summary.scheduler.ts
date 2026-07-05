import cron from "node-cron";
import { prisma } from "../config/prisma";
import { NotificationType } from "@prisma/client";

export const startSummaryScheduler = () => {
  console.log("Summary scheduler started");

  cron.schedule("0 9 * * *", async () => {
    try {
      const users =
        await prisma.user.findMany({
          where: {
            isActive: true,
            organizationId: {
              not: null,
            },
          },
        });

      for (const user of users) {
        const pending =
          await prisma.followUp.count({
            where: {
              userId: user.id,
              status: "PENDING",
            },
          });

        const leads =
          await prisma.lead.count({
            where: {
              assignedToId: user.id,
            },
          });

          if (pending === 0 && leads === 0) {
            continue;
          }
          

        await prisma.notification.create({
          data: {
            organizationId:
              user.organizationId!,

            userId: user.id,

            title:
              "Daily Summary",

            message:
              `You have ${pending} pending followups and ${leads} assigned leads.`,

            type:
              NotificationType.SYSTEM,
          },
        });
      }
    } catch (err) {
      console.error(err);
    }
  });
};
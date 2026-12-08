import cron from "node-cron";
import { prisma } from "../config/prisma";
import { NotificationEntity, NotificationType, Role } from "@prisma/client";

export const startSummaryScheduler = () => {
  console.log("Summary scheduler started");

  cron.schedule("0 9 * * *", async () => {
    try {
      const users = await prisma.user.findMany({
        where: {
          isActive: true,
          organizationId: {
            not: null,
          },
          role: {
            in: [Role.ADMIN, Role.COUNSELOR],
          },
          organization: {
            isActive: true,
          },
        },
        select: {
          id: true,
          organizationId: true,
        },
      });

      for (const user of users) {
        const organizationId = user.organizationId!;

        const [pending, leads] = await Promise.all([
          prisma.followUp.count({
            where: {
              organizationId,
              status: "PENDING",
              lead: {
                is: {
                  organizationId,
                  assignedToId: user.id,
                },
              },
            },
          }),
          prisma.lead.count({
            where: {
              organizationId,
              assignedToId: user.id,
            },
          }),
        ]);

        if (pending === 0 && leads === 0) {
          continue;
        }

        await prisma.notification.create({
          data: {
            organizationId,
            userId: user.id,
            title: "Daily Summary",
            message: `You have ${pending} pending followups and ${leads} assigned leads.`,
            type: NotificationType.SYSTEM,
            entityType: NotificationEntity.DASHBOARD,
          },
        });
      }
    } catch (err) {
      console.error("Summary scheduler error:", err);
    }
  });
};

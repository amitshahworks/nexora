import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";

export class NotificationService {

  async getNotifications(
    organizationId: string,
    userId: string,
    page = 1,
    limit = 20
  ) {
    const skip = (page - 1) * limit;

    const total =
      await prisma.notification.count({
        where: {
          organizationId,
          userId,
        },
      });

    const notifications =
      await prisma.notification.findMany({
        where: {
          organizationId,
          userId,
        },

        skip,
        take: limit,

        orderBy: {
          createdAt: "desc",
        },
      });

    return {
      notifications,

      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(
          total / limit
        ),
      },
    };
  }

  async markAsRead(
    organizationId: string,
    userId: string,
    notificationId: string
  ) {
     const notification =
      await prisma.notification.findFirst({
        where: {
          id: notificationId,
          organizationId,
          userId,
        },
      });

    if (!notification) {
      throw new AppError(
        "Notification not found",
        404
      );
    }

    return prisma.notification.update({
      where: {
        id: notificationId,
      },

      data: {
        isRead: true,
      },
    });
  }

  async markAllAsRead(
    organizationId: string,
    userId: string
  ) {
    await prisma.notification.updateMany({
      where: {
        organizationId,
        userId,
        isRead: false,
      },

      data: {
        isRead: true,
      },
    });

    return {
      success: true,
    };
  }
}
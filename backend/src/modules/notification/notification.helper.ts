import {
  NotificationType,
  NotificationEntity,
} from "@prisma/client";

import { prisma }
  from "../../config/prisma";

interface CreateNotificationInput {
  organizationId: string;
  userId: string;

  title: string;
  message: string;

  type: NotificationType;

  entity?: NotificationEntity;
  entityId?: string;
}

export const createNotification =
  async (
    data: CreateNotificationInput
  ) => {

    return prisma.notification.create({
      data,
    });
  };
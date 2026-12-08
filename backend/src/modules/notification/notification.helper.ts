import {
  NotificationType,
  NotificationEntity,
  Prisma,
} from "@prisma/client";

import { prisma }
  from "../../config/prisma";

interface CreateNotificationInput {
  organizationId: string;
  userId: string;

  title: string;
  message: string;

  type: NotificationType;

  entityType?: NotificationEntity;
  entityId?: string;
}

type NotificationClient = Pick<Prisma.TransactionClient, "notification">;

export const createNotification =
  async (
    data: CreateNotificationInput,
    client: NotificationClient = prisma
  ) => {

    return client.notification.create({
      data,
    });
  };

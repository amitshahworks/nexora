import {
  PrismaClient,
  NotificationType,
  NotificationEntity,
} from "@prisma/client";

export async function seedNotifications(
  prisma: PrismaClient,
  organizations: any,
  users: any,
  followups: any
) {
  async function createNotifications(
    organization: any,
    followupList: any[]
  ) {
    for (const followup of followupList) {
      const existing =
        await prisma.notification.findFirst({
          where: {
            entityId: followup.id,

            entityType:
              NotificationEntity.FOLLOWUP,
          },
        });

      if (existing) continue;

      await prisma.notification.create({
        data: {
          organizationId:
            organization.id,

          userId:
            followup.userId,

          title:
            "Follow-up Due",

          message:
            "A follow-up has been scheduled for one of your assigned leads.",

          type:
            NotificationType.FOLLOWUP_DUE,

          entityType:
            NotificationEntity.FOLLOWUP,

          entityId:
            followup.id,

          isRead: false,
        },
      });
    }
  }

  await createNotifications(
    organizations["nexora-demo"],
    followups.nexora
  );

  await createNotifications(
    organizations["abc-institute"],
    followups.abc
  );

  await createNotifications(
    organizations["xyz-academy"],
    followups.xyz
  );
}
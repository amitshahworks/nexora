/**
 * Seeds notifications for development follow-up workflows.
 *
 * Notifications are generated from seeded follow-ups so counselors can test
 * notification dropdowns, unread states, entity links, and follow-up reminders
 * with realistic CRM data.
 */

import {
  NotificationEntity,
  NotificationType,
  PrismaClient,
} from "@prisma/client";

type SeedOrganization = {
  id: string;
  name: string;
  slug: string;
};

type SeedOrganizations = Record<string, SeedOrganization>;

type SeedFollowup = {
  id: string;
  userId: string;
};

type SeedFollowupBucket = {
  nexora: SeedFollowup[];
  brightFuture: SeedFollowup[];
  globalTech: SeedFollowup[];
};

/**
 * Creates follow-up notifications for one organization.
 *
 * Each notification belongs to the same organization and user as the follow-up,
 * preserving tenant isolation and ownership in the seeded notification data.
 */
async function createFollowupNotifications(
  prisma: PrismaClient,
  organization: SeedOrganization,
  followupList: SeedFollowup[]
): Promise<void> {
  for (const followup of followupList) {
    await prisma.notification.create({
      data: {
        organizationId: organization.id,
        userId: followup.userId,

        title: "Follow-up Due",
        message:
          "A follow-up has been scheduled for one of your assigned leads.",

        type: NotificationType.FOLLOWUP_DUE,
        entityType: NotificationEntity.FOLLOWUP,
        entityId: followup.id,

        isRead: false,
      },
    });
  }
}

/**
 * Seeds notifications across all demo organizations.
 */
export async function seedNotifications(
  prisma: PrismaClient,
  organizations: SeedOrganizations,
  _users: unknown,
  followups: SeedFollowupBucket
): Promise<void> {
  await createFollowupNotifications(
    prisma,
    organizations["nexora-university"],
    followups.nexora
  );

  await createFollowupNotifications(
    prisma,
    organizations["bright-future-institute"],
    followups.brightFuture
  );

  await createFollowupNotifications(
    prisma,
    organizations["global-tech-academy"],
    followups.globalTech
  );
}
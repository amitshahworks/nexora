"use strict";
/**
 * Seeds notifications for development follow-up workflows.
 *
 * Notifications are generated from seeded follow-ups so counselors can test
 * notification dropdowns, unread states, entity links, and follow-up reminders
 * with realistic CRM data.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.seedNotifications = seedNotifications;
const client_1 = require("@prisma/client");
/**
 * Creates follow-up notifications for one organization.
 *
 * Each notification belongs to the same organization and user as the follow-up,
 * preserving tenant isolation and ownership in the seeded notification data.
 */
async function createFollowupNotifications(prisma, organization, followupList) {
    for (const followup of followupList) {
        await prisma.notification.create({
            data: {
                organizationId: organization.id,
                userId: followup.userId,
                title: "Follow-up Due",
                message: "A follow-up has been scheduled for one of your assigned leads.",
                type: client_1.NotificationType.FOLLOWUP_DUE,
                entityType: client_1.NotificationEntity.FOLLOWUP,
                entityId: followup.id,
                isRead: false,
            },
        });
    }
}
/**
 * Seeds notifications across all demo organizations.
 */
async function seedNotifications(prisma, organizations, _users, followups) {
    await createFollowupNotifications(prisma, organizations["nexora-university"], followups.nexora);
    await createFollowupNotifications(prisma, organizations["bright-future-institute"], followups.brightFuture);
    await createFollowupNotifications(prisma, organizations["global-tech-academy"], followups.globalTech);
}
//# sourceMappingURL=notifications.seed.js.map
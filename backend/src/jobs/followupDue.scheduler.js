"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startFollowupDueScheduler = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const prisma_1 = require("../config/prisma");
const client_1 = require("@prisma/client");
const startFollowupDueScheduler = () => {
    console.log("Followup Due scheduler started.");
    node_cron_1.default.schedule("*/5 * * * *", async () => {
        try {
            console.log("Checking due followups...");
            const dueFollowUps = await prisma_1.prisma.followUp.findMany({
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
                await prisma_1.prisma.notification.create({
                    data: {
                        organizationId: followUp.organizationId,
                        userId: followUp.userId,
                        title: "Follow Up Due",
                        message: `Follow up due for ${followUp.lead.name}`,
                        type: client_1.NotificationType.FOLLOWUP_DUE,
                        entityType: client_1.NotificationEntity.FOLLOWUP,
                        entityId: followUp.id,
                    },
                });
                await prisma_1.prisma.followUp.update({
                    where: {
                        id: followUp.id,
                    },
                    data: {
                        notificationSent: true,
                    },
                });
            }
            if (dueFollowUps.length > 0) {
                console.log(`Created ${dueFollowUps.length} followup due notifications`);
            }
        }
        catch (error) {
            console.error("Notification scheduler error:", error);
        }
    });
};
exports.startFollowupDueScheduler = startFollowupDueScheduler;
//# sourceMappingURL=followupDue.scheduler.js.map
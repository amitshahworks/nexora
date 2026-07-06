"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startOverdueScheduler = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const prisma_1 = require("../config/prisma");
const client_1 = require("@prisma/client");
const startOverdueScheduler = () => {
    console.log("Overdue scheduler started");
    node_cron_1.default.schedule("0 * * * *", async () => {
        try {
            const overdue = await prisma_1.prisma.followUp.findMany({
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
                await prisma_1.prisma.notification.create({
                    data: {
                        organizationId: item.organizationId,
                        userId: item.userId,
                        title: "Overdue Follow Up",
                        message: `${item.lead.name} follow up is overdue.`,
                        type: client_1.NotificationType.FOLLOWUP_DUE,
                    },
                });
                await prisma_1.prisma.followUp.update({
                    where: {
                        id: item.id,
                    },
                    data: {
                        overdueReminderSent: true,
                    },
                });
            }
        }
        catch (err) {
            console.error(err);
        }
    });
};
exports.startOverdueScheduler = startOverdueScheduler;
//# sourceMappingURL=overdue.scheduler.js.map
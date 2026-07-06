"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startSummaryScheduler = void 0;
const node_cron_1 = __importDefault(require("node-cron"));
const prisma_1 = require("../config/prisma");
const client_1 = require("@prisma/client");
const startSummaryScheduler = () => {
    console.log("Summary scheduler started");
    node_cron_1.default.schedule("0 9 * * *", async () => {
        try {
            const users = await prisma_1.prisma.user.findMany({
                where: {
                    isActive: true,
                    organizationId: {
                        not: null,
                    },
                },
            });
            for (const user of users) {
                const pending = await prisma_1.prisma.followUp.count({
                    where: {
                        userId: user.id,
                        status: "PENDING",
                    },
                });
                const leads = await prisma_1.prisma.lead.count({
                    where: {
                        assignedToId: user.id,
                    },
                });
                if (pending === 0 && leads === 0) {
                    continue;
                }
                await prisma_1.prisma.notification.create({
                    data: {
                        organizationId: user.organizationId,
                        userId: user.id,
                        title: "Daily Summary",
                        message: `You have ${pending} pending followups and ${leads} assigned leads.`,
                        type: client_1.NotificationType.SYSTEM,
                    },
                });
            }
        }
        catch (err) {
            console.error(err);
        }
    });
};
exports.startSummaryScheduler = startSummaryScheduler;
//# sourceMappingURL=summary.scheduler.js.map
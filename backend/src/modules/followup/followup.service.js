"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FollowUpService = void 0;
const client_1 = require("@prisma/client");
const notification_helper_1 = require("../notification/notification.helper");
const prisma_1 = require("../../config/prisma");
const app_error_1 = require("../../utils/app-error");
class FollowUpService {
    async createFollowUp(organizationId, leadId, userId, data) {
        const lead = await prisma_1.prisma.lead.findFirst({
            where: {
                id: leadId,
                organizationId,
            },
        });
        if (!lead) {
            throw new app_error_1.AppError("Lead not found", 404);
        }
        const followUp = await prisma_1.prisma.followUp.create({
            data: {
                organizationId,
                leadId,
                userId,
                title: data.title,
                notes: data.notes,
                dueDate: new Date(data.dueDate),
            },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                lead: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });
        await (0, notification_helper_1.createNotification)({
            organizationId,
            userId,
            title: "New Follow Up",
            message: `Follow up created for ${lead.name}`,
            type: client_1.NotificationType.FOLLOWUP_DUE,
        });
        return followUp;
    }
    async getLeadFollowUps(organizationId, leadId) {
        return prisma_1.prisma.followUp.findMany({
            where: {
                organizationId,
                leadId,
            },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                lead: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
            orderBy: {
                dueDate: "asc",
            },
        });
    }
    async updateFollowUpStatus(organizationId, followUpId, status) {
        const followUp = await prisma_1.prisma.followUp.findFirst({
            where: {
                id: followUpId,
                organizationId,
            },
        });
        if (!followUp) {
            throw new app_error_1.AppError("Follow up not found", 404);
        }
        return prisma_1.prisma.followUp.update({
            where: {
                id: followUpId,
            },
            data: {
                status,
            },
            include: {
                user: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
                lead: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
        });
    }
    async getAllFollowUps(organizationId) {
        return prisma_1.prisma.followUp.findMany({
            where: {
                organizationId,
            },
            include: {
                lead: {
                    select: {
                        id: true,
                        name: true,
                        phone: true,
                    },
                },
                user: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
            },
            orderBy: {
                dueDate: "asc",
            },
        });
    }
    async getTodayFollowUps(organizationId) {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date();
        end.setHours(23, 59, 59, 999);
        return prisma_1.prisma.followUp.findMany({
            where: {
                organizationId,
                dueDate: {
                    gte: start,
                    lte: end,
                },
                status: client_1.FollowUpStatus.PENDING,
            },
            include: {
                lead: true,
                user: true,
            },
            orderBy: {
                dueDate: "asc",
            },
        });
    }
    async getUpcomingFollowUps(organizationId) {
        return prisma_1.prisma.followUp.findMany({
            where: {
                organizationId,
                dueDate: {
                    gt: new Date(),
                },
                status: client_1.FollowUpStatus.PENDING,
            },
            include: {
                lead: true,
                user: true,
            },
            orderBy: {
                dueDate: "asc",
            },
        });
    }
    async getOverdueFollowUps(organizationId) {
        return prisma_1.prisma.followUp.findMany({
            where: {
                organizationId,
                dueDate: {
                    lt: new Date(),
                },
                status: client_1.FollowUpStatus.PENDING,
            },
            include: {
                lead: true,
                user: true,
            },
            orderBy: {
                dueDate: "asc",
            },
        });
    }
    async deleteFollowUp(organizationId, followUpId) {
        const followUp = await prisma_1.prisma.followUp.findFirst({
            where: {
                id: followUpId,
                organizationId,
            },
        });
        if (!followUp) {
            throw new app_error_1.AppError("Follow up not found", 404);
        }
        await prisma_1.prisma.followUp.delete({
            where: {
                id: followUpId,
            },
        });
        return {
            message: "Follow up deleted successfully",
        };
    }
    async markCompleted(organizationId, followUpId) {
        return this.updateFollowUpStatus(organizationId, followUpId, client_1.FollowUpStatus.COMPLETED);
    }
}
exports.FollowUpService = FollowUpService;
//# sourceMappingURL=followup.service.js.map
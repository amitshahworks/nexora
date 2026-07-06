"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DashboardService = void 0;
const prisma_1 = require("../../config/prisma");
const client_1 = require("@prisma/client");
class DashboardService {
    async getStats(organizationId) {
        const [totalLeads, newLeads, contactedLeads, qualifiedLeads, admissions, lostLeads, pendingFollowUps,] = await Promise.all([
            prisma_1.prisma.lead.count({
                where: {
                    organizationId,
                },
            }),
            prisma_1.prisma.lead.count({
                where: {
                    organizationId,
                    status: "NEW",
                },
            }),
            prisma_1.prisma.lead.count({
                where: {
                    organizationId,
                    status: "CONTACTED",
                },
            }),
            prisma_1.prisma.lead.count({
                where: {
                    organizationId,
                    status: "QUALIFIED",
                },
            }),
            prisma_1.prisma.lead.count({
                where: {
                    organizationId,
                    status: "ADMISSION_DONE",
                },
            }),
            prisma_1.prisma.lead.count({
                where: {
                    organizationId,
                    status: "LOST",
                },
            }),
            prisma_1.prisma.followUp.count({
                where: {
                    organizationId,
                    status: "PENDING",
                },
            }),
        ]);
        return {
            totalLeads,
            newLeads,
            contactedLeads,
            qualifiedLeads,
            admissions,
            lostLeads,
            pendingFollowUps,
        };
    }
    async getSources(organizationId) {
        const leads = await prisma_1.prisma.lead.groupBy({
            by: ["source"],
            where: {
                organizationId,
            },
            _count: {
                source: true,
            },
        });
        return leads.map((item) => ({
            source: item.source ?? "Unknown",
            count: item._count.source,
        }));
    }
    async getPipeline(organizationId) {
        const pipeline = await prisma_1.prisma.lead.groupBy({
            by: ["stage"],
            where: {
                organizationId,
            },
            _count: {
                stage: true,
            },
        });
        return pipeline.map((item) => ({
            stage: item.stage,
            count: item._count.stage,
        }));
    }
    async getRecentActivities(organizationId) {
        return prisma_1.prisma.leadActivity.findMany({
            where: {
                organizationId,
            },
            include: {
                lead: {
                    select: {
                        id: true,
                        name: true,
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
                createdAt: "desc",
            },
            take: 20,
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
                status: "PENDING",
                dueDate: {
                    gte: start,
                    lte: end,
                },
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
    async getOverdueFollowUps(organizationId) {
        return prisma_1.prisma.followUp.findMany({
            where: {
                organizationId,
                status: "PENDING",
                dueDate: {
                    lt: new Date(),
                },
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
    async getCounselorStats(organizationId) {
        const counselors = await prisma_1.prisma.user.findMany({
            where: {
                organizationId,
                isActive: true,
                role: client_1.Role.COUNSELOR,
            },
            select: {
                id: true,
                name: true,
                role: true,
            },
        });
        const result = await Promise.all(counselors.map(async (counselor) => {
            const assigned = await prisma_1.prisma.lead.count({
                where: {
                    organizationId,
                    assignedToId: counselor.id,
                },
            });
            const qualified = await prisma_1.prisma.lead.count({
                where: {
                    organizationId,
                    assignedToId: counselor.id,
                    status: "QUALIFIED",
                },
            });
            const admissions = await prisma_1.prisma.lead.count({
                where: {
                    organizationId,
                    assignedToId: counselor.id,
                    status: "ADMISSION_DONE",
                },
            });
            return {
                id: counselor.id,
                name: counselor.name,
                role: counselor.role,
                assigned,
                qualified,
                admissions,
            };
        }));
        return result;
    }
    async getMonthlyTrends(organizationId) {
        const leads = await prisma_1.prisma.lead.findMany({
            where: {
                organizationId,
            },
            select: {
                createdAt: true,
                status: true,
            },
        });
        const months = {};
        leads.forEach((lead) => {
            const month = lead.createdAt.toLocaleString("default", {
                month: "short",
                year: "numeric",
            });
            if (!months[month]) {
                months[month] = {
                    leads: 0,
                    admissions: 0,
                };
            }
            months[month].leads++;
            if (lead.status ===
                "ADMISSION_DONE") {
                months[month]
                    .admissions++;
            }
        });
        return Object.entries(months).map(([month, data]) => ({
            month,
            ...data,
        }));
    }
}
exports.DashboardService = DashboardService;
//# sourceMappingURL=dashboard.service.js.map
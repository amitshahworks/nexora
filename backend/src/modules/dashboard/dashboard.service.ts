import { prisma } from "../../config/prisma";
import { Role } from "@prisma/client";

export class DashboardService {

  async getStats(
    organizationId: string
    ) {

    const [
        totalLeads,
        newLeads,
        contactedLeads,
        qualifiedLeads,
        admissions,
        lostLeads,
        pendingFollowUps,
    ] = await Promise.all([

        prisma.lead.count({
        where: {
            organizationId,
        },
        }),

        prisma.lead.count({
        where: {
            organizationId,
            status: "NEW",
        },
        }),

        prisma.lead.count({
        where: {
            organizationId,
            status: "CONTACTED",
        },
        }),

        prisma.lead.count({
        where: {
            organizationId,
            status: "QUALIFIED",
        },
        }),

        prisma.lead.count({
        where: {
            organizationId,
            status: "ADMISSION_DONE",
        },
        }),

        prisma.lead.count({
        where: {
            organizationId,
            status: "LOST",
        },
        }),

        prisma.followUp.count({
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

  async getSources(
    organizationId: string
    ) {

    const leads =
        await prisma.lead.groupBy({
        by: ["source"],

        where: {
            organizationId,
        },

        _count: {
            source: true,
        },
        });

        return leads.map((item) => ({
            source:
            item.source ?? "Unknown",

            count:
            item._count.source,
        }));
    }

    async getPipeline(
    organizationId: string
    ) {
    const pipeline =
        await prisma.lead.groupBy({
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

    async getRecentActivities(
    organizationId: string
    ) {
    return prisma.leadActivity.findMany({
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

  async getTodayFollowUps(
    organizationId: string
    ) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date();
    end.setHours(23, 59, 59, 999);

    return prisma.followUp.findMany({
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

    async getOverdueFollowUps(
    organizationId: string
    ) {
    return prisma.followUp.findMany({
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

  async getCounselorStats(
    organizationId: string
    ) {
    const counselors =
        await prisma.user.findMany({
        where: {
            organizationId,
            isActive: true,
            role: Role.COUNSELOR,
        },

        select: {
            id: true,
            name: true,
            role: true,
        },
        });

    const result =
        await Promise.all(
        counselors.map(
            async (counselor) => {

            const assigned =
                await prisma.lead.count({
                where: {
                    organizationId,
                    assignedToId:
                    counselor.id,
                },
                });

            const qualified =
                await prisma.lead.count({
                where: {
                    organizationId,
                    assignedToId:
                    counselor.id,
                    status:
                    "QUALIFIED",
                },
                });

            const admissions =
                await prisma.lead.count({
                where: {
                    organizationId,
                    assignedToId:
                    counselor.id,
                    status:
                    "ADMISSION_DONE",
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
            }
        )
        );

    return result;
    }

  async getMonthlyTrends(
    organizationId: string
    ) {

    const leads =
        await prisma.lead.findMany({
        where: {
            organizationId,
        },

        select: {
            createdAt: true,
            status: true,
        },
        });

    const months: Record<
        string,
        {
        leads: number;
        admissions: number;
        }
    > = {};

    leads.forEach((lead) => {

        const month =
        lead.createdAt.toLocaleString(
            "default",
            {
            month: "short",
            year: "numeric",
            }
        );

        if (!months[month]) {
        months[month] = {
            leads: 0,
            admissions: 0,
        };
        }

        months[month].leads++;

        if (
        lead.status ===
        "ADMISSION_DONE"
        ) {
        months[month]
            .admissions++;
        }
    });

    return Object.entries(
        months
    ).map(
        ([month, data]) => ({
        month,
        ...data,
        })
    );
    }

}
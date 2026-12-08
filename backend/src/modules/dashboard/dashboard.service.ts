import { prisma } from "../../config/prisma";
import { Role } from "@prisma/client";
import {
  buildFollowUpAccessWhere,
  buildLeadAccessWhere,
  LeadAccessContext,
} from "../lead/lead.helper";

export class DashboardService {

  async getStats(
    context: LeadAccessContext
    ) {
    const leadWhere = buildLeadAccessWhere(context);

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
        where: leadWhere,
        }),

        prisma.lead.count({
        where: { ...leadWhere, status: "NEW" },
        }),

        prisma.lead.count({
        where: { ...leadWhere, status: "CONTACTED" },
        }),

        prisma.lead.count({
        where: { ...leadWhere, status: "QUALIFIED" },
        }),

        prisma.lead.count({
        where: { ...leadWhere, status: "ADMISSION_DONE" },
        }),

        prisma.lead.count({
        where: { ...leadWhere, status: "LOST" },
        }),

        prisma.followUp.count({
        where: buildFollowUpAccessWhere(context, {
            status: "PENDING",
        }),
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
    context: LeadAccessContext
    ) {

    const leads =
        await prisma.lead.groupBy({
        by: ["source"],

        where: buildLeadAccessWhere(context),

        _count: {
            _all: true,
        },
        });

        return leads.map((item) => ({
            source:
            item.source ?? "Unknown",

            count:
            item._count._all,
        }));
    }

    async getPipeline(
    context: LeadAccessContext
    ) {
    const pipeline =
        await prisma.lead.groupBy({
        by: ["stage"],

        where: buildLeadAccessWhere(context),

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
    context: LeadAccessContext
    ) {
    return prisma.leadActivity.findMany({
        where: {
        organizationId: context.organizationId,
        lead: {
            is: buildLeadAccessWhere(context),
        },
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
    context: LeadAccessContext
    ) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date();
    end.setHours(23, 59, 59, 999);

    return prisma.followUp.findMany({
        where: buildFollowUpAccessWhere(context, {
            status: "PENDING",
            dueDate: {
                gte: start,
                lte: end,
            },
        }),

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
    context: LeadAccessContext
    ) {
    return prisma.followUp.findMany({
        where: buildFollowUpAccessWhere(context, {
            status: "PENDING",
            dueDate: {
                lt: new Date(),
            },
        }),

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
    context: LeadAccessContext
    ) {
    const counselors =
        await prisma.user.findMany({
        where: {
            organizationId: context.organizationId,
            isActive: true,
            role: Role.COUNSELOR,
            ...(context.role === Role.COUNSELOR
                ? { id: context.userId }
                : {}),
        },

        select: {
            id: true,
            name: true,
            role: true,
        },
        });

    if (counselors.length === 0) {
      return [];
    }

    const counselorIds = counselors.map((c) => c.id);
    const grouped = await prisma.lead.groupBy({
      by: ["assignedToId", "status"],
      where: {
        ...buildLeadAccessWhere(context),
        assignedToId:
          counselorIds.length === 1
            ? counselorIds[0]
            : { in: counselorIds },
      },
      _count: {
        _all: true,
      },
    });

    const statsMap = new Map<
      string,
      { assigned: number; qualified: number; admissions: number }
    >();
    for (const row of grouped) {
      if (!row.assignedToId) continue;
      const entry = statsMap.get(row.assignedToId) ?? {
        assigned: 0,
        qualified: 0,
        admissions: 0,
      };
      const count = row._count._all;
      entry.assigned += count;
      if (row.status === "QUALIFIED") entry.qualified += count;
      if (row.status === "ADMISSION_DONE") entry.admissions += count;
      statsMap.set(row.assignedToId, entry);
    }

    return counselors.map((counselor) => {
      const stats = statsMap.get(counselor.id) ?? {
        assigned: 0,
        qualified: 0,
        admissions: 0,
      };
      return {
        id: counselor.id,
        name: counselor.name,
        role: counselor.role,
        ...stats,
      };
    });
    }

  async getMonthlyTrends(
    context: LeadAccessContext
    ) {
    const now = new Date();
    const startDate = new Date(
      now.getFullYear(),
      now.getMonth() - 11,
      1
    );

    const leads =
        await prisma.lead.findMany({
        where: {
          ...buildLeadAccessWhere(context),
          createdAt: { gte: startDate },
        },

        select: {
            createdAt: true,
            status: true,
        },
        orderBy: {
            createdAt: "asc",
        },
        });

    const months: Record<
        string,
        {
        month: string;
        leads: number;
        admissions: number;
        }
    > = {};

    leads.forEach((lead) => {
        const year = lead.createdAt.getFullYear();
        const monthIndex = String(lead.createdAt.getMonth() + 1).padStart(2, "0");
        const key = `${year}-${monthIndex}`;
        const label = lead.createdAt.toLocaleString(
            "en-US",
            {
            month: "short",
            year: "numeric",
            }
        );

        if (!months[key]) {
        months[key] = {
            month: label,
            leads: 0,
            admissions: 0,
        };
        }

        months[key].leads++;

        if (
        lead.status ===
        "ADMISSION_DONE"
        ) {
        months[key]
            .admissions++;
        }
    });

    return Object.keys(months)
        .sort()
        .map((key) => months[key]);
    }

}

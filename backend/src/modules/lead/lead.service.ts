import { ActivityType, LeadStatus, NotificationType, LeadStage } from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import { CreateLeadInput, GetLeadsQuery} from "./lead.types";
import { createNotification, } from "../notification/notification.helper";

export class LeadService {

  async createLead(
    organizationId: string,
    data: CreateLeadInput
  ) {

    const lead =
      await prisma.lead.create({
        data: {
          organizationId,

          name: data.name,

          phone: data.phone,

          email: data.email,

          source: data.source,

          notes: data.notes,

          assignedToId:
            data.assignedToId,
        },

        include: {
          assignedTo: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
      });

      await prisma.leadActivity.create({
        data: {
            organizationId,

            leadId: lead.id,

            userId: data.assignedToId ?? null,

            type: ActivityType.CREATED,

            message: "Lead created",
        },
        });

        if (data.assignedToId) {
        await createNotification({
            organizationId,
            userId: data.assignedToId,
            title: "New Lead Assigned",
            message: `${lead.name} has been assigned to you.`,
            type: NotificationType.LEAD_ASSIGNED,
        });
        }

    return lead;
  }

  async getLeads(
    organizationId: string,
    query: GetLeadsQuery
    ) {

    const page =
        Number(query.page) || 1;

    const limit =
        Number(query.limit) || 10;

    const skip =
        (page - 1) * limit;

    const where: any = {
        organizationId,
    };

    if (query.search) {
        where.OR = [
        {
            name: {
            contains: query.search,
            mode: "insensitive",
            },
        },
        {
            email: {
            contains: query.search,
            mode: "insensitive",
            },
        },
        {
            phone: {
            contains: query.search,
            mode: "insensitive",
            },
        },
        ];
    }

    if (query.status) {
        where.status = query.status;
    }

    if (query.assignedToId) {
        where.assignedToId =
        query.assignedToId;
    }

    const total =
        await prisma.lead.count({
        where,
        });

    const leads =
        await prisma.lead.findMany({
        where,

        skip,

        take: limit,

        include: {
            assignedTo: {
            select: {
                id: true,
                name: true,
                email: true,
            },
            },
        },

        orderBy: {
            createdAt: "desc",
        },
        });

    return {
        leads,

        pagination: {
        total,
        page,
        limit,
        totalPages:
            Math.ceil(total / limit),
        },
    };
    }

    async getLeadById(
    organizationId: string,
    leadId: string
    ) {
    const lead =
        await prisma.lead.findFirst({
        where: {
            id: leadId,
            organizationId,
        },

        include: {
            assignedTo: {
            select: {
                id: true,
                name: true,
                email: true,
            },
            },

            LeadNotes: {
            include: {
                user: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
                },
            },

            orderBy: {
                createdAt: "desc",
            },
            },

            followUps: {
            include: {
                user: {
                select: {
                    id: true,
                    name: true,
                    email: true,
                },
                },
            },

            orderBy: {
                dueDate: "asc",
            },
            },

            activities: {
            include: {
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
            },

            documents: true,
        },
        });

    if (!lead) {
        throw new AppError(
        "Lead not found",
        404
        );
    }

    return lead;
    }

    async assignLead(
    organizationId: string,
    leadId: string,
    assignedToId: string
    ) {

    const counselor =
        await prisma.user.findFirst({
        where: {
            id: assignedToId,
            organizationId,
            isActive: true,
        },
        });

    if (!counselor) {
        throw new AppError(
        "User not found or inactive",
        404
        );
    }

    const lead =
        await prisma.lead.findFirst({
        where: {
            id: leadId,
            organizationId,
        },
        });

    if (!lead) {
        throw new AppError(
        "Lead not found",
        404
        );
    }

    const updatedLead =
        await prisma.lead.update({
        where: {
            id: leadId,
        },

        data: {
            assignedToId,
        },

        include: {
            assignedTo: {
            select: {
                id: true,
                name: true,
                email: true,
            },
            },
        },
        });

        await prisma.leadActivity.create({
        data: {
            organizationId,

            leadId,

            userId: assignedToId,

            type: ActivityType.ASSIGNED,

            message: `Lead assigned to ${counselor.name}`,
        },
        });

        await createNotification({
        organizationId,

        userId: assignedToId,

        title: "New Lead Assigned",

        message:
            `${lead.name} has been assigned to you.`,

        type:NotificationType.LEAD_ASSIGNED,
        });
        

    return updatedLead;
    }

    async updateLeadStatus(
    organizationId: string,
    leadId: string,
    status: LeadStatus
    ) {

    const lead =
        await prisma.lead.findFirst({
        where: {
            id: leadId,
            organizationId,
        },
        });

    if (!lead) {
        throw new AppError(
        "Lead not found",
        404
        );
    }

    const oldStatus = lead.status;

    const updatedLead =
        await prisma.lead.update({
        where: {
            id: leadId,
        },

        data: {
            status,
        },

        include: {
            assignedTo: {
            select: {
                id: true,
                name: true,
                email: true,
            },
            },
        },
        });

        if (lead.assignedToId) {
        await createNotification({
            organizationId,

            userId:
            lead.assignedToId,

            title:
            "Lead Status Updated",

            message:
            `${lead.name} status changed to ${status}`,

            type: NotificationType.STATUS_CHANGED,
        });
        }

        await prisma.leadActivity.create({
        data: {
            organizationId,

            leadId,

            type: ActivityType.STATUS_CHANGED,

            message: `Status changed from ${oldStatus} to ${status}`,
        },
        });

    return updatedLead;
    }

    async getLeadActivities(
    organizationId: string,
    leadId: string
    ) {

    const activities =
        await prisma.leadActivity.findMany({
        where: {
            organizationId,
            leadId,
        },

        include: {
            lead:{
                select:{
                    id: true,
                    name: true,
                },
            },
            user: {
            select: {
                id: true,
                name: true,
                email: true,
            },
            },
        },

        orderBy: {
            createdAt: "desc",
        },
        });

    return activities;
    }

    async createLeadNote(
    organizationId: string,
    leadId: string,
    userId: string,
    note: string
    ) {

    const lead =
        await prisma.lead.findFirst({
        where: {
            id: leadId,
            organizationId,
        },
        });

    if (!lead) {
        throw new AppError(
        "Lead not found",
        404
        );
    }

    const leadNote =
        await prisma.leadNote.create({
        data: {
            organizationId,
            leadId,
            userId,
            note,
        },

        include: {
            user: {
            select: {
                id: true,
                name: true,
                email: true,
            },
            },
        },
        });

    await prisma.leadActivity.create({
        data: {
        organizationId,
        leadId,
        userId,

        type: ActivityType.NOTE_ADDED,

        message: "Note added",
        },
    });
    return leadNote;
    }


    async getLeadNotes(
    organizationId: string,
    leadId: string
    ) {

    return prisma.leadNote.findMany({
        where: {
        organizationId,
        leadId,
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
            email: true,
            },
        },
        },

        orderBy: {
        createdAt: "desc",
        },
    });
    }

    async importLeads(
    organizationId: string,
    leads: any[]
    ) {
    const data = leads.map((lead) => ({
        organizationId,
        name: lead.name,
        phone: lead.phone,
        email: lead.email,
        source: lead.source,
        notes: lead.notes,
    }));

    await prisma.lead.createMany({
        data,
        skipDuplicates: true,
    });

    return {
        imported: data.length,
    };
    }

    async exportLeads(
    organizationId: string
    ) {
    return prisma.lead.findMany({
        where: {
        organizationId,
        },

        select: {
        name: true,
        phone: true,
        email: true,
        source: true,
        status: true,
        createdAt: true,
        },
    });
    }

    async updateLeadStage(
    organizationId: string,
    leadId: string,
    stage: LeadStage
    ) {
    const lead =
        await prisma.lead.findFirst({
        where: {
            id: leadId,
            organizationId,
        },
        });

    if (!lead) {
        throw new AppError(
        "Lead not found",
        404
        );
    }

    return prisma.lead.update({
        where: {
        id: leadId,
        },

        data: {
        stage,
        },
    });
    }

    async getPipeline(organizationId: string) {
    const pipeline = await prisma.lead.groupBy({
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

}

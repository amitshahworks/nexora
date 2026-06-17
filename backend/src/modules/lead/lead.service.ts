import { prisma } from "../../config/prisma";
import { CreateLeadInput, GetLeadsQuery} from "./lead.types";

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

}
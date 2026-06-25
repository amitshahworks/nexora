import {FollowUpStatus, NotificationType} from "@prisma/client";
import { createNotification } from "../notification/notification.helper";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";

import {
  CreateFollowUpInput,
} from "./followup.types";

export class FollowUpService {

  async createFollowUp(
    organizationId: string,
    leadId: string,
    userId: string,
    data: CreateFollowUpInput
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

    const followUp =
      await prisma.followUp.create({
        data: {
          organizationId,
          leadId,
          userId,

          title: data.title,
          notes: data.notes,
          dueDate: new Date(
            data.dueDate
          ),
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

      await createNotification({
      organizationId,

      userId,

      title: "New Follow Up",

      message:
        `Follow up created for ${lead.name}`,

      type:
        NotificationType.FOLLOWUP_DUE,
    });

    return followUp;
  }

  async getLeadFollowUps(
    organizationId: string,
    leadId: string
  ) {

    return prisma.followUp.findMany({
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

  async updateFollowUpStatus(
    organizationId: string,
    followUpId: string,
    status: FollowUpStatus
  ) {

    const followUp =
      await prisma.followUp.findFirst({
        where: {
          id: followUpId,
          organizationId,
        },
      });

    if (!followUp) {
      throw new AppError(
        "Follow up not found",
        404
      );
    }

    return prisma.followUp.update({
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

  async getAllFollowUps(
    organizationId: string
  ) {
    return prisma.followUp.findMany({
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
        dueDate: {
          gte: start,
          lte: end,
        },
        status: FollowUpStatus.PENDING,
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

  async getUpcomingFollowUps(
    organizationId: string
  ) {
    return prisma.followUp.findMany({
      where: {
        organizationId,
        dueDate: {
          gt: new Date(),
        },
        status: FollowUpStatus.PENDING,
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

  async getOverdueFollowUps(
    organizationId: string
  ) {
    return prisma.followUp.findMany({
      where: {
        organizationId,
        dueDate: {
          lt: new Date(),
        },
        status: FollowUpStatus.PENDING,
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

  async deleteFollowUp(
    organizationId: string,
    followUpId: string
  ) {
    const followUp =
      await prisma.followUp.findFirst({
        where: {
          id: followUpId,
          organizationId,
        },
      });

    if (!followUp) {
      throw new AppError(
        "Follow up not found",
        404
      );
    }

    await prisma.followUp.delete({
      where: {
        id: followUpId,
      },
    });

    return {
      message:
        "Follow up deleted successfully",
    };
  }

  async markCompleted(
    organizationId: string,
    followUpId: string
  ) {
    return this.updateFollowUpStatus(
      organizationId,
      followUpId,
      FollowUpStatus.COMPLETED
    );
  }
}
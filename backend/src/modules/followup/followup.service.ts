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
}
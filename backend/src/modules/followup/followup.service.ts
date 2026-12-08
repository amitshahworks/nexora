import { FollowUpStatus, NotificationEntity, NotificationType, Prisma } from "@prisma/client";

import { createNotification } from "../notification/notification.helper";
import { AutomationExecutor } from "../automation/automation.executor";
import { AutomationEvent } from "../automation/automation.events";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import {
  buildFollowUpAccessWhere,
  findAccessibleLeadOrThrow,
  LeadAccessContext,
} from "../lead/lead.helper";

import { CreateFollowUpInput } from "./followup.types";

export class FollowUpService {
  private automationExecutor = new AutomationExecutor();

  async createFollowUp(
    context: LeadAccessContext,
    leadId: string,
    data: CreateFollowUpInput
  ) {
    const lead = await findAccessibleLeadOrThrow(context, leadId);

    const followUp = await prisma.$transaction(async (tx) => {
      const createdFollowUp = await tx.followUp.create({
        data: {
          organizationId: context.organizationId,
          leadId: lead.id,
          userId: context.userId,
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

      await createNotification({
        organizationId: context.organizationId,
        userId: lead.assignedToId ?? context.userId,
        title: "New Follow Up",
        message: `Follow up created for ${lead.name}`,
        type: NotificationType.FOLLOWUP_DUE,
        entityType: NotificationEntity.FOLLOWUP,
        entityId: createdFollowUp.id,
      }, tx);

      return createdFollowUp;
    });

    try {
      await this.automationExecutor.execute({
        event: AutomationEvent.FOLLOWUP_CREATED,
        organizationId: context.organizationId,
        leadId: lead.id,
        triggeredByUserId: context.userId,
        dedupeKey: `followup-created:${followUp.id}`,
      });
    } catch (error) {
      console.error("FOLLOWUP_CREATED automation failed", {
        organizationId: context.organizationId,
        leadId: lead.id,
        error,
      });
    }

    return followUp;
  }

  async getLeadFollowUps(
    context: LeadAccessContext,
    leadId: string
  ) {
    await findAccessibleLeadOrThrow(context, leadId);

    return prisma.followUp.findMany({
      where: buildFollowUpAccessWhere(context, { leadId }),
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
    context: LeadAccessContext,
    followUpId: string,
    status: FollowUpStatus
  ) {
    const followUp = await this.findAccessibleFollowUp(context, followUpId);

    return prisma.followUp.update({
      where: {
        id: followUp.id,
      },
      data: {
        status,
        ...(status === FollowUpStatus.PENDING
          ? { notificationSent: false, overdueReminderSent: false }
          : {}),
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

  async getAllFollowUps(context: LeadAccessContext) {
    return prisma.followUp.findMany({
      where: buildFollowUpAccessWhere(context),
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

  async getTodayFollowUps(context: LeadAccessContext) {
    const start = new Date();
    start.setHours(0, 0, 0, 0);

    const end = new Date();
    end.setHours(23, 59, 59, 999);

    return prisma.followUp.findMany({
      where: buildFollowUpAccessWhere(context, {
        dueDate: {
          gte: start,
          lte: end,
        },
        status: FollowUpStatus.PENDING,
      }),
      include: {
        lead: {
          select: {
            id: true,
            name: true,
            phone: true,
            status: true,
            stage: true,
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
        dueDate: "asc",
      },
    });
  }

  async getUpcomingFollowUps(context: LeadAccessContext) {
    return prisma.followUp.findMany({
      where: buildFollowUpAccessWhere(context, {
        dueDate: {
          gt: new Date(),
        },
        status: FollowUpStatus.PENDING,
      }),
      include: {
        lead: {
          select: {
            id: true,
            name: true,
            phone: true,
            status: true,
            stage: true,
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
        dueDate: "asc",
      },
    });
  }

  async getOverdueFollowUps(context: LeadAccessContext) {
    return prisma.followUp.findMany({
      where: buildFollowUpAccessWhere(context, {
        dueDate: {
          lt: new Date(),
        },
        status: FollowUpStatus.PENDING,
      }),
      include: {
        lead: {
          select: {
            id: true,
            name: true,
            phone: true,
            status: true,
            stage: true,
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
        dueDate: "asc",
      },
    });
  }

  async deleteFollowUp(context: LeadAccessContext, followUpId: string) {
    const followUp = await this.findAccessibleFollowUp(context, followUpId);

    await prisma.followUp.delete({
      where: {
        id: followUp.id,
      },
    });

    return {
      message: "Follow up deleted successfully",
    };
  }

  async markCompleted(context: LeadAccessContext, followUpId: string) {
    return this.updateFollowUpStatus(
      context,
      followUpId,
      FollowUpStatus.COMPLETED
    );
  }

  private async findAccessibleFollowUp(
    context: LeadAccessContext,
    followUpId: string
  ) {
    const where: Prisma.FollowUpWhereInput = buildFollowUpAccessWhere(context, {
      id: followUpId,
    });

    const followUp = await prisma.followUp.findFirst({
      where,
      select: {
        id: true,
      },
    });

    if (!followUp) {
      throw new AppError("Follow up not found", 404);
    }

    return followUp;
  }
}

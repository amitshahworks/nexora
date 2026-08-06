/**
 * Handles CRM lead business logic.
 *
 * This service enforces tenant isolation, counselor ownership rules, lead
 * activity logging, assignment validation, notifications, pagination, filters,
 * sorting, import, export, and internal automation behavior for the Lead
 * module.
 */

import {
  ActivityType,
  LeadStage,
  LeadStatus,
  Prisma,
  Role,
} from "@prisma/client";

import {
  prisma,
} from "../../config/prisma";

import {
  AppError,
} from "../../utils/app-error";

import {
  buildPaginationMeta,
  getPagination,
} from "../../utils/pagination";

import {
  AutomationExecutor,
} from "../automation/automation.executor";

import {
  AutomationEvent,
} from "../automation/automation.events";

import {
  createLeadActivity,
  findCounselorOrThrow,
  findLeadOrThrow,
  notifyLeadAssigned,
  notifyLeadStatusChanged,
} from "./lead.helper";

import type {
  AssignLeadInput,
  CreateLeadInput,
  GetLeadsQuery,
  UpdateLeadInput,
  UpdateLeadStageInput,
  UpdateLeadStatusInput,
} from "./lead.types";

export class LeadService {
  /**
   * Executes secondary CRM automations after successful business operations.
   *
   * Automation failures are isolated from core lead operations so provider or
   * template issues never prevent a valid lead action from completing.
   */
  private automationExecutor =
    new AutomationExecutor();

  /**
   * Creates a new lead inside the authenticated organization.
   *
   * If an assignee is provided, the assignee must be an active counselor from
   * the same organization. This prevents cross-tenant assignment and accidental
   * assignment to admins, viewers, or inactive users.
   *
   * After the lead and activity records are created successfully, the
   * LEAD_CREATED automation is executed as a secondary process.
   */
  async createLead(
    organizationId: string,
    currentUserId: string,
    data: CreateLeadInput
  ) {
    if (data.assignedToId) {
      await findCounselorOrThrow(
        organizationId,
        data.assignedToId
      );
    }

    const lead =
      await prisma.lead.create({
        data: {
          organizationId,
          name:
            data.name,
          phone:
            data.phone,
          email:
            data.email,
          source:
            data.source,
          notes:
            data.notes,
          assignedToId:
            data.assignedToId,
          stage:
            data.stage ??
            LeadStage.NEW,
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

    await createLeadActivity({
      organizationId,
      leadId:
        lead.id,
      userId:
        currentUserId,
      type:
        ActivityType.CREATED,
      message:
        "Lead created",
    });

    if (data.assignedToId) {
      await notifyLeadAssigned({
        organizationId,
        userId:
          data.assignedToId,
        leadId:
          lead.id,
        leadName:
          lead.name,
      });
    }

    /*
     * Communication automation is intentionally non-blocking for the business
     * operation. A missing template, inactive provider, or provider failure
     * must never roll back or hide an otherwise valid lead creation.
     */
    try {
      await this.automationExecutor.execute({
        event:
          AutomationEvent.LEAD_CREATED,

        organizationId,

        leadId:
          lead.id,

        triggeredByUserId:
          currentUserId,
      });
    } catch (error) {
      console.error(
        "LEAD_CREATED automation failed",
        {
          organizationId,
          leadId:
            lead.id,
          triggeredByUserId:
            currentUserId,
          error,
        }
      );
    }

    return lead;
  }

  /**
   * Returns leads visible to the authenticated user.
   *
   * Admins and viewers can access organization leads. Counselors are restricted
   * to leads assigned to them, even if they manipulate query parameters.
   */
  async getLeads(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    query: GetLeadsQuery
  ) {
    const {
      page,
      limit,
      skip,
    } = getPagination(
      query
    );

    const where: Prisma.LeadWhereInput =
      {
        organizationId,
      };

    if (
      currentUserRole ===
      Role.COUNSELOR
    ) {
      where.assignedToId =
        currentUserId;
    }

    if (query.search) {
      where.OR = [
        {
          name: {
            contains:
              query.search,
            mode:
              "insensitive",
          },
        },
        {
          email: {
            contains:
              query.search,
            mode:
              "insensitive",
          },
        },
        {
          phone: {
            contains:
              query.search,
            mode:
              "insensitive",
          },
        },
        {
          source: {
            contains:
              query.search,
            mode:
              "insensitive",
          },
        },
      ];
    }

    if (query.status) {
      where.status =
        query.status;
    }

    if (query.stage) {
      where.stage =
        query.stage;
    }

    if (query.source) {
      where.source = {
        contains:
          query.source,
        mode:
          "insensitive",
      };
    }

    if (
      query.assignedToId &&
      currentUserRole !==
        Role.COUNSELOR
    ) {
      where.assignedToId =
        query.assignedToId;
    }

    if (
      query.startDate ||
      query.endDate
    ) {
      where.createdAt = {};

      if (query.startDate) {
        where.createdAt.gte =
          new Date(
            query.startDate
          );
      }

      if (query.endDate) {
        where.createdAt.lte =
          new Date(
            query.endDate
          );
      }
    }

    const sortBy =
      query.sortBy ??
      "createdAt";

    const sortOrder =
      query.sortOrder ??
      "desc";

    const total =
      await prisma.lead.count({
        where,
      });

    const leads =
      await prisma.lead.findMany({
        where,
        skip,
        take:
          limit,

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
          [sortBy]:
            sortOrder,
        },
      });

    return {
      leads,

      pagination:
        buildPaginationMeta(
          total,
          page,
          limit
        ),
    };
  }

  /**
   * Returns a single lead with notes, follow-ups, activities, and documents.
   *
   * Counselors can only open leads assigned to them. This protects against IDOR
   * attacks where a counselor changes the lead ID in the URL.
   */
  async getLeadById(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    leadId: string
  ) {
    const where: Prisma.LeadWhereInput =
      {
        id:
          leadId,
        organizationId,
      };

    if (
      currentUserRole ===
      Role.COUNSELOR
    ) {
      where.assignedToId =
        currentUserId;
    }

    const lead =
      await prisma.lead.findFirst({
        where,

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
              createdAt:
                "desc",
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
              dueDate:
                "asc",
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
              createdAt:
                "desc",
            },
          },

          documents:
            true,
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

  /**
   * Updates editable lead profile fields.
   *
   * Counselors can update only their assigned leads. Admins can update any lead
   * inside the organization.
   */
  async updateLead(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    leadId: string,
    data: UpdateLeadInput
  ) {
    const lead =
      await this.getScopedLead(
        organizationId,
        currentUserId,
        currentUserRole,
        leadId
      );

    const updatedLead =
      await prisma.lead.update({
        where: {
          id:
            lead.id,
        },

        data: {
          name:
            data.name,
          phone:
            data.phone,
          email:
            data.email,
          source:
            data.source,
          notes:
            data.notes,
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

    await createLeadActivity({
      organizationId,
      leadId,
      userId:
        currentUserId,
      type:
        ActivityType.STATUS_CHANGED,
      message:
        "Lead details updated",
    });

    return updatedLead;
  }

  /**
   * Deletes a lead and its dependent CRM records.
   *
   * LeadActivity does not currently cascade on delete, so dependent records are
   * removed explicitly inside a transaction before deleting the lead.
   */
  async deleteLead(
    organizationId: string,
    leadId: string
  ) {
    const lead =
      await findLeadOrThrow(
        organizationId,
        leadId
      );

    await prisma.$transaction(
      async (tx) => {
        await tx.leadActivity.deleteMany({
          where: {
            organizationId,
            leadId:
              lead.id,
          },
        });

        await tx.leadNote.deleteMany({
          where: {
            organizationId,
            leadId:
              lead.id,
          },
        });

        await tx.followUp.deleteMany({
          where: {
            organizationId,
            leadId:
              lead.id,
          },
        });

        await tx.leadDocument.deleteMany({
          where: {
            organizationId,
            leadId:
              lead.id,
          },
        });

        /*
         * Communication logs use SetNull for the lead relationship, so they are
         * preserved as audit records when the lead is deleted.
         */
        await tx.lead.delete({
          where: {
            id:
              lead.id,
          },
        });
      }
    );

    return {
      message:
        "Lead deleted successfully",
    };
  }

  /**
   * Assigns a lead to an active counselor in the same organization.
   */
  async assignLead(
    organizationId: string,
    currentUserId: string,
    leadId: string,
    data: AssignLeadInput
  ) {
    const counselor =
      await findCounselorOrThrow(
        organizationId,
        data.assignedToId
      );

    const lead =
      await findLeadOrThrow(
        organizationId,
        leadId
      );

    const updatedLead =
      await prisma.lead.update({
        where: {
          id:
            lead.id,
        },

        data: {
          assignedToId:
            counselor.id,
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

    await createLeadActivity({
      organizationId,
      leadId,
      userId:
        currentUserId,
      type:
        ActivityType.ASSIGNED,
      message:
        `Lead assigned to ${counselor.name}`,
    });

    await notifyLeadAssigned({
      organizationId,
      userId:
        counselor.id,
      leadId,
      leadName:
        lead.name,
    });

    return updatedLead;
  }

  /**
   * Updates a lead's admission status.
   */
  async updateLeadStatus(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    leadId: string,
    data: UpdateLeadStatusInput
  ) {
    const lead =
      await this.getScopedLead(
        organizationId,
        currentUserId,
        currentUserRole,
        leadId
      );

    const oldStatus =
      lead.status;

    const updatedLead =
      await prisma.lead.update({
        where: {
          id:
            lead.id,
        },

        data: {
          status:
            data.status,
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

    await createLeadActivity({
      organizationId,
      leadId,
      userId:
        currentUserId,
      type:
        ActivityType.STATUS_CHANGED,
      message:
        `Status changed from ${oldStatus} to ${data.status}`,
    });

    if (lead.assignedToId) {
      await notifyLeadStatusChanged({
        organizationId,
        userId:
          lead.assignedToId,
        leadId,
        leadName:
          lead.name,
        status:
          data.status,
      });
    }

    return updatedLead;
  }

  /**
   * Updates a lead's pipeline stage.
   */
  async updateLeadStage(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    leadId: string,
    data: UpdateLeadStageInput
  ) {
    const lead =
      await this.getScopedLead(
        organizationId,
        currentUserId,
        currentUserRole,
        leadId
      );

    const oldStage =
      lead.stage;

    const updatedLead =
      await prisma.lead.update({
        where: {
          id:
            lead.id,
        },

        data: {
          stage:
            data.stage,
        },
      });

    await createLeadActivity({
      organizationId,
      leadId,
      userId:
        currentUserId,
      type:
        ActivityType.STATUS_CHANGED,
      message:
        `Stage changed from ${oldStage} to ${data.stage}`,
    });

    return updatedLead;
  }

  /**
   * Returns lead activities for a tenant-owned lead.
   */
  async getLeadActivities(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    leadId: string
  ) {
    await this.getScopedLead(
      organizationId,
      currentUserId,
      currentUserRole,
      leadId
    );

    return prisma.leadActivity.findMany({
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
        createdAt:
          "desc",
      },
    });
  }

  /**
   * Adds a note to a lead and records the action in the activity timeline.
   */
  async createLeadNote(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    leadId: string,
    note: string
  ) {
    const lead =
      await this.getScopedLead(
        organizationId,
        currentUserId,
        currentUserRole,
        leadId
      );

    const leadNote =
      await prisma.leadNote.create({
        data: {
          organizationId,
          leadId:
            lead.id,
          userId:
            currentUserId,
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

    await createLeadActivity({
      organizationId,
      leadId,
      userId:
        currentUserId,
      type:
        ActivityType.NOTE_ADDED,
      message:
        "Note added",
    });

    return leadNote;
  }

  /**
   * Returns notes for a tenant-owned lead.
   */
  async getLeadNotes(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    leadId: string
  ) {
    await this.getScopedLead(
      organizationId,
      currentUserId,
      currentUserRole,
      leadId
    );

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
        createdAt:
          "desc",
      },
    });
  }

  /**
   * Imports leads from parsed CSV rows.
   *
   * Duplicate emails inside the same organization are skipped. Rows without a
   * name or phone are also skipped because those fields are required by the CRM.
   *
   * Imported leads do not trigger automation in the current phase. Bulk import
   * automation will be introduced only after deduplication, rate limiting, and
   * campaign safeguards are implemented.
   */
  async importLeads(
    organizationId: string,
    leads: Array<
      Record<
        string,
        string
      >
    >
  ) {
    let imported =
      0;

    let skipped =
      0;

    const duplicates: string[] =
      [];

    for (const row of leads) {
      const name =
        row.name?.trim();

      const phone =
        row.phone?.trim();

      const email =
        row.email?.trim() ||
        undefined;

      if (
        !name ||
        !phone
      ) {
        skipped++;
        continue;
      }

      if (email) {
        const existingLead =
          await prisma.lead.findFirst({
            where: {
              organizationId,
              email,
            },
          });

        if (existingLead) {
          skipped++;
          duplicates.push(
            email
          );
          continue;
        }
      }

      await prisma.lead.create({
        data: {
          organizationId,
          name,
          phone,
          email,
          source:
            row.source?.trim(),
          notes:
            row.notes?.trim(),
        },
      });

      imported++;
    }

    return {
      imported,
      skipped,
      duplicates,
    };
  }

  /**
   * Returns lead data formatted for CSV export.
   */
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
        stage: true,
        createdAt: true,
      },

      orderBy: {
        createdAt:
          "desc",
      },
    });
  }

  /**
   * Returns pipeline counts grouped by lead stage.
   */
  async getPipeline(
    organizationId: string
  ) {
    const pipeline =
      await prisma.lead.groupBy({
        by: [
          "stage",
        ],

        where: {
          organizationId,
        },

        _count: {
          stage:
            true,
        },
      });

    return pipeline.map(
      (item) => ({
        stage:
          item.stage,

        count:
          item._count.stage,
      })
    );
  }

  /**
   * Returns a lead while applying counselor ownership restrictions.
   */
  private async getScopedLead(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    leadId: string
  ) {
    const where: Prisma.LeadWhereInput =
      {
        id:
          leadId,
        organizationId,
      };

    if (
      currentUserRole ===
      Role.COUNSELOR
    ) {
      where.assignedToId =
        currentUserId;
    }

    const lead =
      await prisma.lead.findFirst({
        where,
      });

    if (!lead) {
      throw new AppError(
        "Lead not found",
        404
      );
    }

    return lead;
  }
}
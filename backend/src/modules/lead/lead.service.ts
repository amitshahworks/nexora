/**
 * Handles CRM lead business logic.
 *
 * This service enforces tenant isolation, counselor ownership rules, lead
 * activity logging, assignment validation, notifications, pagination, filters,
 * sorting, import, export, and internal automation behavior for the Lead
 * module.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { DOCUMENT_UPLOAD_DIR } from "../../middlewares/upload.middleware";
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
import { subscriptionService } from "../subscription/subscription.service";

import {
  buildLeadAccessWhere,
  createLeadActivity,
  findCounselorOrThrow,
  findAccessibleLeadOrThrow,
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

  private async triggerAutomation(input: {
    event: AutomationEvent;
    organizationId: string;
    leadId: string;
    triggeredByUserId: string;
    dedupeKey?: string;
    metadata?: Record<string, unknown>;
  }) {
    try {
      await this.automationExecutor.execute(input);
    } catch (error) {
      console.error(`${input.event} automation failed`, {
        organizationId: input.organizationId,
        leadId: input.leadId,
        triggeredByUserId: input.triggeredByUserId,
        error,
      });
    }
  }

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
    currentUserRole: Role,
    data: CreateLeadInput
  ) {
    if (
      currentUserRole === Role.COUNSELOR &&
      data.assignedToId &&
      data.assignedToId !== currentUserId
    ) {
      throw new AppError("Counselors cannot assign leads to other users", 403);
    }

    const assignedToId =
      currentUserRole === Role.COUNSELOR
        ? currentUserId
        : data.assignedToId;

    if (assignedToId) {
      await findCounselorOrThrow(
        organizationId,
        assignedToId
      );
    }

    const lead = await prisma.$transaction(async (tx) => {
      await subscriptionService.assertWithinLeadLimit(tx, organizationId, 1);

      const createdLead = await tx.lead.create({
        data: {
          organizationId,
          name: data.name,
          phone: data.phone,
          email: data.email,
          source: data.source,
          notes: data.notes,
          assignedToId,
          stage: data.stage ?? LeadStage.NEW,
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

      await createLeadActivity(
        {
          organizationId,
          leadId: createdLead.id,
          userId: currentUserId,
          type: ActivityType.CREATED,
          message: "Lead created",
        },
        tx
      );

      if (assignedToId) {
        await notifyLeadAssigned(
          {
            organizationId,
            userId: assignedToId,
            leadId: createdLead.id,
            leadName: createdLead.name,
          },
          tx
        );
      }

      return createdLead;
    });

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
      buildLeadAccessWhere({
        organizationId,
        userId: currentUserId,
        role: currentUserRole,
      });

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

    const ALLOWED_SORT_FIELDS = new Set([
      "createdAt",
      "name",
      "status",
      "stage",
      "source",
    ]);

    if (query.status) {
      if (!Object.values(LeadStatus).includes(query.status)) {
        throw new AppError("Invalid lead status filter", 400);
      }
      where.status = query.status;
    }

    if (query.stage) {
      if (!Object.values(LeadStage).includes(query.stage)) {
        throw new AppError("Invalid lead stage filter", 400);
      }
      where.stage = query.stage;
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
        const start = new Date(query.startDate);
        if (Number.isNaN(start.getTime())) {
          throw new AppError("Invalid startDate filter", 400);
        }
        where.createdAt.gte = start;
      }

      if (query.endDate) {
        const end = new Date(query.endDate);
        if (Number.isNaN(end.getTime())) {
          throw new AppError("Invalid endDate filter", 400);
        }
        where.createdAt.lte = end;
      }
    }

    const sortBy =
      query.sortBy ??
      "createdAt";
    if (!ALLOWED_SORT_FIELDS.has(sortBy)) {
      throw new AppError("Invalid sortBy field", 400);
    }

    const sortOrder =
      query.sortOrder ??
      "desc";
    if (sortOrder !== "asc" && sortOrder !== "desc") {
      throw new AppError("Invalid sortOrder value", 400);
    }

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
    const accessContext = {
      organizationId,
      userId: currentUserId,
      role: currentUserRole,
    };
    const where = buildLeadAccessWhere(
      accessContext,
      leadId
    );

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
            where: {
              organizationId,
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

            orderBy: {
              createdAt:
                "desc",
            },
          },

          followUps: {
            where: {
              organizationId,
              lead: {
                is: buildLeadAccessWhere(accessContext),
              },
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

            orderBy: {
              dueDate:
                "asc",
            },
          },

          activities: {
            where: {
              organizationId,
            },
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

          documents: {
            where: {
              organizationId,
              lead: {
                is: buildLeadAccessWhere(accessContext),
              },
            },
          },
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

    return prisma.$transaction(async (tx) => {
      const updatedLead = await tx.lead.update({
        where: {
          id: lead.id,
        },
        data: {
          name: data.name,
          phone: data.phone,
          email: data.email,
          source: data.source,
          notes: data.notes,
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

      await createLeadActivity(
        {
          organizationId,
          leadId,
          userId: currentUserId,
          type: ActivityType.UPDATED,
          message: "Lead details updated",
        },
        tx
      );

      return updatedLead;
    });
  }

  /**
   * Deletes a lead and its dependent CRM records.
   *
   * LeadActivity does not currently cascade on delete, so dependent records are
   * removed explicitly inside a transaction before deleting the lead.
   */
  async deleteLead(
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role,
    leadId: string
  ) {
    if (currentUserRole !== Role.ADMIN) {
      throw new AppError("Forbidden", 403);
    }

    const lead = await findAccessibleLeadOrThrow(
      {
        organizationId,
        userId: currentUserId,
        role: currentUserRole,
      },
      leadId
    );

    const documents = await prisma.leadDocument.findMany({
      where: {
        organizationId,
        leadId: lead.id,
      },
      select: {
        fileUrl: true,
      },
    });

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

    const storagePrefix = "/uploads/documents/";
    const storageDirectory = path.resolve(process.cwd(), DOCUMENT_UPLOAD_DIR);
    for (const document of documents) {
      if (!document.fileUrl.startsWith(storagePrefix)) continue;
      const storedName = document.fileUrl.slice(storagePrefix.length);
      if (!storedName || path.posix.basename(storedName) !== storedName) continue;
      const filePath = path.resolve(storageDirectory, storedName);
      if (path.dirname(filePath) !== storageDirectory) continue;
      await fs.unlink(filePath).catch((error: NodeJS.ErrnoException) => {
        if (error?.code !== "ENOENT") {
          console.error("Failed to remove lead document file", {
            leadId: lead.id,
            error,
          });
        }
      });
    }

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

    const assignedLead = await prisma.$transaction(async (tx) => {
      const updatedLead = await tx.lead.update({
        where: {
          id: lead.id,
        },
        data: {
          assignedToId: counselor.id,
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

      await createLeadActivity(
        {
          organizationId,
          leadId,
          userId: currentUserId,
          type: ActivityType.ASSIGNED,
          message: `Lead assigned to ${counselor.name}`,
        },
        tx
      );

      await notifyLeadAssigned(
        {
          organizationId,
          userId: counselor.id,
          leadId,
          leadName: lead.name,
        },
        tx
      );

      return updatedLead;
    });

    await this.triggerAutomation({
      event: AutomationEvent.LEAD_ASSIGNED,
      organizationId,
      leadId: assignedLead.id,
      triggeredByUserId: currentUserId,
      dedupeKey: `lead-assigned:${assignedLead.id}:${counselor.id}`,
      metadata: { assignedToId: counselor.id },
    });

    return assignedLead;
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

    const syncedStage =
      data.status === LeadStatus.ADMISSION_DONE
        ? LeadStage.ADMISSION_DONE
        : data.status === LeadStatus.LOST
          ? LeadStage.LOST
          : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const updatedLead = await tx.lead.update({
        where: {
          id: lead.id,
        },
        data: {
          status: data.status,
          ...(syncedStage ? { stage: syncedStage } : {}),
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

      await createLeadActivity(
        {
          organizationId,
          leadId,
          userId: currentUserId,
          type: ActivityType.STATUS_CHANGED,
          message: `Status changed from ${oldStatus} to ${data.status}`,
        },
        tx
      );

      if (lead.assignedToId) {
        await notifyLeadStatusChanged(
          {
            organizationId,
            userId: lead.assignedToId,
            leadId,
            leadName: lead.name,
            status: data.status,
          },
          tx
        );
      }

      return updatedLead;
    });

    if (oldStatus !== data.status) {
      await this.triggerAutomation({
        event: AutomationEvent.LEAD_STATUS_CHANGED,
        organizationId,
        leadId: updated.id,
        triggeredByUserId: currentUserId,
        metadata: { oldStatus, newStatus: data.status },
      });

      if (data.status === LeadStatus.ADMISSION_DONE) {
        await this.triggerAutomation({
          event: AutomationEvent.ADMISSION_COMPLETED,
          organizationId,
          leadId: updated.id,
          triggeredByUserId: currentUserId,
          dedupeKey: `admission-completed:${updated.id}`,
        });
      }
    }

    return updated;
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

    const syncedStatus =
      data.stage === LeadStage.ADMISSION_DONE
        ? LeadStatus.ADMISSION_DONE
        : data.stage === LeadStage.LOST
          ? LeadStatus.LOST
          : undefined;

    const updated = await prisma.$transaction(async (tx) => {
      const updatedLead = await tx.lead.update({
        where: {
          id: lead.id,
        },
        data: {
          stage: data.stage,
          ...(syncedStatus ? { status: syncedStatus } : {}),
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

      await createLeadActivity(
        {
          organizationId,
          leadId,
          userId: currentUserId,
          type: ActivityType.STATUS_CHANGED,
          message: `Stage changed from ${oldStage} to ${data.stage}`,
        },
        tx
      );

      return updatedLead;
    });

    if (oldStage !== data.stage) {
      await this.triggerAutomation({
        event: AutomationEvent.LEAD_STAGE_CHANGED,
        organizationId,
        leadId: updated.id,
        triggeredByUserId: currentUserId,
        metadata: { oldStage, newStage: data.stage },
      });

      if (data.stage === LeadStage.ADMISSION_DONE) {
        await this.triggerAutomation({
          event: AutomationEvent.ADMISSION_COMPLETED,
          organizationId,
          leadId: updated.id,
          triggeredByUserId: currentUserId,
          dedupeKey: `admission-completed:${updated.id}`,
        });
      }
    }

    return updated;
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

    return prisma.$transaction(async (tx) => {
      const leadNote = await tx.leadNote.create({
        data: {
          organizationId,
          leadId: lead.id,
          userId: currentUserId,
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

      await createLeadActivity(
        {
          organizationId,
          leadId,
          userId: currentUserId,
          type: ActivityType.NOTE_ADDED,
          message: "Note added",
        },
        tx
      );

      return leadNote;
    });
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
    await subscriptionService.assertFeatureEnabled(
      organizationId,
      "CSV_IMPORT_EXPORT"
    );

    const MAX_CSV_IMPORT_ROWS = 2000;
    if (leads.length > MAX_CSV_IMPORT_ROWS) {
      throw new AppError(
        `CSV import is limited to ${MAX_CSV_IMPORT_ROWS} rows per upload`,
        400
      );
    }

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

      await prisma.$transaction(async (tx) => {
        await subscriptionService.assertWithinLeadLimit(tx, organizationId, 1);

        await tx.lead.create({
          data: {
            organizationId,
            name,
            phone,
            email,
            source: row.source?.trim(),
            notes: row.notes?.trim(),
          },
        });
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
    organizationId: string,
    currentUserRole: Role
  ) {
    if (currentUserRole !== Role.ADMIN) {
      throw new AppError("Forbidden", 403);
    }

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
    organizationId: string,
    currentUserId: string,
    currentUserRole: Role
  ) {
    const pipeline =
      await prisma.lead.groupBy({
        by: [
          "stage",
        ],

        where: buildLeadAccessWhere({
          organizationId,
          userId: currentUserId,
          role: currentUserRole,
        }),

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
    return findAccessibleLeadOrThrow(
      {
        organizationId,
        userId: currentUserId,
        role: currentUserRole,
      },
      leadId
    );
  }
}

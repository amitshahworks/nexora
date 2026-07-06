"use strict";
/**
 * Handles CRM lead business logic.
 *
 * This service enforces tenant isolation, counselor ownership rules, lead
 * activity logging, assignment validation, notifications, pagination, filters,
 * sorting, import, and export behavior for the Lead module.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.LeadService = void 0;
const client_1 = require("@prisma/client");
const prisma_1 = require("../../config/prisma");
const app_error_1 = require("../../utils/app-error");
const pagination_1 = require("../../utils/pagination");
const lead_helper_1 = require("./lead.helper");
class LeadService {
    /**
     * Creates a new lead inside the authenticated organization.
     *
     * If an assignee is provided, the assignee must be an active counselor from
     * the same organization. This prevents cross-tenant assignment and accidental
     * assignment to admins, viewers, or inactive users.
     */
    async createLead(organizationId, currentUserId, data) {
        if (data.assignedToId) {
            await (0, lead_helper_1.findCounselorOrThrow)(organizationId, data.assignedToId);
        }
        const lead = await prisma_1.prisma.lead.create({
            data: {
                organizationId,
                name: data.name,
                phone: data.phone,
                email: data.email,
                source: data.source,
                notes: data.notes,
                assignedToId: data.assignedToId,
                stage: data.stage ?? client_1.LeadStage.NEW,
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
        await (0, lead_helper_1.createLeadActivity)({
            organizationId,
            leadId: lead.id,
            userId: currentUserId,
            type: client_1.ActivityType.CREATED,
            message: "Lead created",
        });
        if (data.assignedToId) {
            await (0, lead_helper_1.notifyLeadAssigned)({
                organizationId,
                userId: data.assignedToId,
                leadId: lead.id,
                leadName: lead.name,
            });
        }
        return lead;
    }
    /**
     * Returns leads visible to the authenticated user.
     *
     * Admins and viewers can access organization leads. Counselors are restricted
     * to leads assigned to them, even if they manipulate query parameters.
     */
    async getLeads(organizationId, currentUserId, currentUserRole, query) {
        const { page, limit, skip } = (0, pagination_1.getPagination)(query);
        const where = {
            organizationId,
        };
        if (currentUserRole === client_1.Role.COUNSELOR) {
            where.assignedToId = currentUserId;
        }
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
                {
                    source: {
                        contains: query.search,
                        mode: "insensitive",
                    },
                },
            ];
        }
        if (query.status) {
            where.status = query.status;
        }
        if (query.stage) {
            where.stage = query.stage;
        }
        if (query.source) {
            where.source = {
                contains: query.source,
                mode: "insensitive",
            };
        }
        if (query.assignedToId &&
            currentUserRole !== client_1.Role.COUNSELOR) {
            where.assignedToId = query.assignedToId;
        }
        if (query.startDate || query.endDate) {
            where.createdAt = {};
            if (query.startDate) {
                where.createdAt.gte =
                    new Date(query.startDate);
            }
            if (query.endDate) {
                where.createdAt.lte =
                    new Date(query.endDate);
            }
        }
        const sortBy = query.sortBy ?? "createdAt";
        const sortOrder = query.sortOrder ?? "desc";
        const total = await prisma_1.prisma.lead.count({
            where,
        });
        const leads = await prisma_1.prisma.lead.findMany({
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
                [sortBy]: sortOrder,
            },
        });
        return {
            leads,
            pagination: (0, pagination_1.buildPaginationMeta)(total, page, limit),
        };
    }
    /**
     * Returns a single lead with notes, follow-ups, activities, and documents.
     *
     * Counselors can only open leads assigned to them. This protects against IDOR
     * attacks where a counselor changes the lead ID in the URL.
     */
    async getLeadById(organizationId, currentUserId, currentUserRole, leadId) {
        const where = {
            id: leadId,
            organizationId,
        };
        if (currentUserRole === client_1.Role.COUNSELOR) {
            where.assignedToId = currentUserId;
        }
        const lead = await prisma_1.prisma.lead.findFirst({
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
            throw new app_error_1.AppError("Lead not found", 404);
        }
        return lead;
    }
    /**
     * Updates editable lead profile fields.
     *
     * Counselors can update only their assigned leads. Admins can update any lead
     * inside the organization.
     */
    async updateLead(organizationId, currentUserId, currentUserRole, leadId, data) {
        const lead = await this.getScopedLead(organizationId, currentUserId, currentUserRole, leadId);
        const updatedLead = await prisma_1.prisma.lead.update({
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
        await (0, lead_helper_1.createLeadActivity)({
            organizationId,
            leadId,
            userId: currentUserId,
            type: client_1.ActivityType.STATUS_CHANGED,
            message: "Lead details updated",
        });
        return updatedLead;
    }
    /**
     * Deletes a lead and its dependent CRM records.
     *
     * LeadActivity does not currently cascade on delete, so dependent records are
     * removed explicitly inside a transaction before deleting the lead.
     */
    async deleteLead(organizationId, leadId) {
        const lead = await (0, lead_helper_1.findLeadOrThrow)(organizationId, leadId);
        await prisma_1.prisma.$transaction(async (tx) => {
            await tx.leadActivity.deleteMany({
                where: {
                    organizationId,
                    leadId: lead.id,
                },
            });
            await tx.leadNote.deleteMany({
                where: {
                    organizationId,
                    leadId: lead.id,
                },
            });
            await tx.followUp.deleteMany({
                where: {
                    organizationId,
                    leadId: lead.id,
                },
            });
            await tx.leadDocument.deleteMany({
                where: {
                    organizationId,
                    leadId: lead.id,
                },
            });
            await tx.lead.delete({
                where: {
                    id: lead.id,
                },
            });
        });
        return {
            message: "Lead deleted successfully",
        };
    }
    /**
     * Assigns a lead to an active counselor in the same organization.
     */
    async assignLead(organizationId, currentUserId, leadId, data) {
        const counselor = await (0, lead_helper_1.findCounselorOrThrow)(organizationId, data.assignedToId);
        const lead = await (0, lead_helper_1.findLeadOrThrow)(organizationId, leadId);
        const updatedLead = await prisma_1.prisma.lead.update({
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
        await (0, lead_helper_1.createLeadActivity)({
            organizationId,
            leadId,
            userId: currentUserId,
            type: client_1.ActivityType.ASSIGNED,
            message: `Lead assigned to ${counselor.name}`,
        });
        await (0, lead_helper_1.notifyLeadAssigned)({
            organizationId,
            userId: counselor.id,
            leadId,
            leadName: lead.name,
        });
        return updatedLead;
    }
    /**
     * Updates a lead's admission status.
     */
    async updateLeadStatus(organizationId, currentUserId, currentUserRole, leadId, data) {
        const lead = await this.getScopedLead(organizationId, currentUserId, currentUserRole, leadId);
        const oldStatus = lead.status;
        const updatedLead = await prisma_1.prisma.lead.update({
            where: {
                id: lead.id,
            },
            data: {
                status: data.status,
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
        await (0, lead_helper_1.createLeadActivity)({
            organizationId,
            leadId,
            userId: currentUserId,
            type: client_1.ActivityType.STATUS_CHANGED,
            message: `Status changed from ${oldStatus} to ${data.status}`,
        });
        if (lead.assignedToId) {
            await (0, lead_helper_1.notifyLeadStatusChanged)({
                organizationId,
                userId: lead.assignedToId,
                leadId,
                leadName: lead.name,
                status: data.status,
            });
        }
        return updatedLead;
    }
    /**
     * Updates a lead's pipeline stage.
     */
    async updateLeadStage(organizationId, currentUserId, currentUserRole, leadId, data) {
        const lead = await this.getScopedLead(organizationId, currentUserId, currentUserRole, leadId);
        const oldStage = lead.stage;
        const updatedLead = await prisma_1.prisma.lead.update({
            where: {
                id: lead.id,
            },
            data: {
                stage: data.stage,
            },
        });
        await (0, lead_helper_1.createLeadActivity)({
            organizationId,
            leadId,
            userId: currentUserId,
            type: client_1.ActivityType.STATUS_CHANGED,
            message: `Stage changed from ${oldStage} to ${data.stage}`,
        });
        return updatedLead;
    }
    /**
     * Returns lead activities for a tenant-owned lead.
     */
    async getLeadActivities(organizationId, currentUserId, currentUserRole, leadId) {
        await this.getScopedLead(organizationId, currentUserId, currentUserRole, leadId);
        return prisma_1.prisma.leadActivity.findMany({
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
    /**
     * Adds a note to a lead and records the action in the activity timeline.
     */
    async createLeadNote(organizationId, currentUserId, currentUserRole, leadId, note) {
        const lead = await this.getScopedLead(organizationId, currentUserId, currentUserRole, leadId);
        const leadNote = await prisma_1.prisma.leadNote.create({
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
        await (0, lead_helper_1.createLeadActivity)({
            organizationId,
            leadId,
            userId: currentUserId,
            type: client_1.ActivityType.NOTE_ADDED,
            message: "Note added",
        });
        return leadNote;
    }
    /**
     * Returns notes for a tenant-owned lead.
     */
    async getLeadNotes(organizationId, currentUserId, currentUserRole, leadId) {
        await this.getScopedLead(organizationId, currentUserId, currentUserRole, leadId);
        return prisma_1.prisma.leadNote.findMany({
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
    /**
     * Imports leads from parsed CSV rows.
     *
     * Duplicate emails inside the same organization are skipped. Rows without a
     * name or phone are also skipped because those fields are required by the CRM.
     */
    async importLeads(organizationId, leads) {
        let imported = 0;
        let skipped = 0;
        const duplicates = [];
        for (const row of leads) {
            const name = row.name?.trim();
            const phone = row.phone?.trim();
            const email = row.email?.trim() || undefined;
            if (!name || !phone) {
                skipped++;
                continue;
            }
            if (email) {
                const existingLead = await prisma_1.prisma.lead.findFirst({
                    where: {
                        organizationId,
                        email,
                    },
                });
                if (existingLead) {
                    skipped++;
                    duplicates.push(email);
                    continue;
                }
            }
            await prisma_1.prisma.lead.create({
                data: {
                    organizationId,
                    name,
                    phone,
                    email,
                    source: row.source?.trim(),
                    notes: row.notes?.trim(),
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
    async exportLeads(organizationId) {
        return prisma_1.prisma.lead.findMany({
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
                createdAt: "desc",
            },
        });
    }
    /**
     * Returns pipeline counts grouped by lead stage.
     */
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
    /**
     * Returns a lead while applying counselor ownership restrictions.
     */
    async getScopedLead(organizationId, currentUserId, currentUserRole, leadId) {
        const where = {
            id: leadId,
            organizationId,
        };
        if (currentUserRole === client_1.Role.COUNSELOR) {
            where.assignedToId = currentUserId;
        }
        const lead = await prisma_1.prisma.lead.findFirst({
            where,
        });
        if (!lead) {
            throw new app_error_1.AppError("Lead not found", 404);
        }
        return lead;
    }
}
exports.LeadService = LeadService;
//# sourceMappingURL=lead.service.js.map
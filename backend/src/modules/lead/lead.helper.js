"use strict";
/**
 * Shared helper functions for the Lead module.
 *
 * These helpers centralize common lead operations such as tenant-safe lookups,
 * counselor validation, activity creation, and lead-related notifications.
 * Keeping this logic here prevents duplicated security checks across the
 * service layer.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.findLeadOrThrow = findLeadOrThrow;
exports.findCounselorOrThrow = findCounselorOrThrow;
exports.createLeadActivity = createLeadActivity;
exports.notifyLeadAssigned = notifyLeadAssigned;
exports.notifyLeadStatusChanged = notifyLeadStatusChanged;
const client_1 = require("@prisma/client");
const prisma_1 = require("../../config/prisma");
const app_error_1 = require("../../utils/app-error");
const notification_helper_1 = require("../notification/notification.helper");
/**
 * Finds a lead inside the authenticated organization.
 *
 * This prevents IDOR vulnerabilities by ensuring a lead can only be accessed
 * through the organization that owns it.
 */
async function findLeadOrThrow(organizationId, leadId) {
    const lead = await prisma_1.prisma.lead.findFirst({
        where: {
            id: leadId,
            organizationId,
        },
    });
    if (!lead) {
        throw new app_error_1.AppError("Lead not found", 404);
    }
    return lead;
}
/**
 * Finds an active counselor within the organization.
 *
 * Leads can only be assigned to active counselors in the same tenant. Admins,
 * viewers, Super Admins, and users from other organizations are rejected.
 */
async function findCounselorOrThrow(organizationId, counselorId) {
    const counselor = await prisma_1.prisma.user.findFirst({
        where: {
            id: counselorId,
            organizationId,
            isActive: true,
            role: client_1.Role.COUNSELOR,
        },
        select: {
            id: true,
            name: true,
            email: true,
        },
    });
    if (!counselor) {
        throw new app_error_1.AppError("Counselor not found or inactive", 404);
    }
    return counselor;
}
/**
 * Creates a lead activity entry.
 *
 * Activities provide a tenant-scoped audit trail for important CRM actions
 * such as assignment, status changes, stage updates, and notes.
 */
async function createLeadActivity(data) {
    return prisma_1.prisma.leadActivity.create({
        data: {
            organizationId: data.organizationId,
            leadId: data.leadId,
            userId: data.userId ?? null,
            type: data.type,
            message: data.message,
        },
    });
}
/**
 * Notifies a counselor when a lead is assigned to them.
 */
async function notifyLeadAssigned(data) {
    return (0, notification_helper_1.createNotification)({
        organizationId: data.organizationId,
        userId: data.userId,
        title: "New Lead Assigned",
        message: `${data.leadName} has been assigned to you.`,
        type: client_1.NotificationType.LEAD_ASSIGNED,
        entity: "LEAD",
        entityId: data.leadId,
    });
}
/**
 * Notifies the assigned counselor when a lead status changes.
 */
async function notifyLeadStatusChanged(data) {
    return (0, notification_helper_1.createNotification)({
        organizationId: data.organizationId,
        userId: data.userId,
        title: "Lead Status Updated",
        message: `${data.leadName} status changed to ${data.status}.`,
        type: client_1.NotificationType.STATUS_CHANGED,
        entity: "LEAD",
        entityId: data.leadId,
    });
}
//# sourceMappingURL=lead.helper.js.map
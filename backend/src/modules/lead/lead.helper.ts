/**
 * Shared helper functions for the Lead module.
 *
 * These helpers centralize common lead operations such as tenant-safe lookups,
 * counselor validation, activity creation, and lead-related notifications.
 * Keeping this logic here prevents duplicated security checks across the
 * service layer.
 */

import {
  ActivityType,
  Lead,
  NotificationType,
  Role,
} from "@prisma/client";

import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import { createNotification } from "../notification/notification.helper";

/**
 * Finds a lead inside the authenticated organization.
 *
 * This prevents IDOR vulnerabilities by ensuring a lead can only be accessed
 * through the organization that owns it.
 */
export async function findLeadOrThrow(
  organizationId: string,
  leadId: string
): Promise<Lead> {
  const lead = await prisma.lead.findFirst({
    where: {
      id: leadId,
      organizationId,
    },
  });

  if (!lead) {
    throw new AppError("Lead not found", 404);
  }

  return lead;
}

/**
 * Finds an active counselor within the organization.
 *
 * Leads can only be assigned to active counselors in the same tenant. Admins,
 * viewers, Super Admins, and users from other organizations are rejected.
 */
export async function findCounselorOrThrow(
  organizationId: string,
  counselorId: string
) {
  const counselor = await prisma.user.findFirst({
    where: {
      id: counselorId,
      organizationId,
      isActive: true,
      role: Role.COUNSELOR,
    },

    select: {
      id: true,
      name: true,
      email: true,
    },
  });

  if (!counselor) {
    throw new AppError("Counselor not found or inactive", 404);
  }

  return counselor;
}

/**
 * Creates a lead activity entry.
 *
 * Activities provide a tenant-scoped audit trail for important CRM actions
 * such as assignment, status changes, stage updates, and notes.
 */
export async function createLeadActivity(data: {
  organizationId: string;
  leadId: string;
  userId?: string | null;
  type: ActivityType;
  message: string;
}) {
  return prisma.leadActivity.create({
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
export async function notifyLeadAssigned(data: {
  organizationId: string;
  userId: string;
  leadId: string;
  leadName: string;
}) {
  return createNotification({
    organizationId: data.organizationId,
    userId: data.userId,
    title: "New Lead Assigned",
    message: `${data.leadName} has been assigned to you.`,
    type: NotificationType.LEAD_ASSIGNED,
    entity: "LEAD",
    entityId: data.leadId,
  });
}

/**
 * Notifies the assigned counselor when a lead status changes.
 */
export async function notifyLeadStatusChanged(data: {
  organizationId: string;
  userId: string;
  leadId: string;
  leadName: string;
  status: string;
}) {
  return createNotification({
    organizationId: data.organizationId,
    userId: data.userId,
    title: "Lead Status Updated",
    message: `${data.leadName} status changed to ${data.status}.`,
    type: NotificationType.STATUS_CHANGED,
    entity: "LEAD",
    entityId: data.leadId,
  });
}
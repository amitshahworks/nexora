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
  NotificationEntity,
  NotificationType,
  Prisma,
  Role,
} from "@prisma/client";

import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import { createNotification } from "../notification/notification.helper";

/**
 * Tenant and user context used by lead-owned resources.
 * The organization ID must come from the authenticated request, never a body
 * or query parameter.
 */
export interface LeadAccessContext {
  organizationId: string;
  userId: string;
  role: Role;
}

type LeadActivityClient = Pick<Prisma.TransactionClient, "leadActivity">;
type LeadNotificationClient = Pick<Prisma.TransactionClient, "notification">;

/**
 * Creates the canonical lead filter for a tenant user. Counselors are limited
 * to assigned leads; Admins and Viewers retain organization-wide read scope.
 */
export function buildLeadAccessWhere(
  context: LeadAccessContext,
  leadId?: string
): Prisma.LeadWhereInput {
  if (
    context.role !== Role.ADMIN &&
    context.role !== Role.COUNSELOR &&
    context.role !== Role.VIEWER
  ) {
    throw new AppError("Forbidden", 403);
  }

  return {
    organizationId: context.organizationId,
    ...(leadId ? { id: leadId } : {}),
    ...(context.role === Role.COUNSELOR
      ? { assignedToId: context.userId }
      : {}),
  };
}

/**
 * Applies the parent lead's tenant and counselor ownership rules to follow-up
 * queries. This also protects against inconsistent organization IDs on linked
 * rows because the Prisma relations do not enforce same-tenant foreign keys.
 */
export function buildFollowUpAccessWhere(
  context: LeadAccessContext,
  filters: Prisma.FollowUpWhereInput = {}
): Prisma.FollowUpWhereInput {
  return {
    ...filters,
    organizationId: context.organizationId,
    lead: {
      is: buildLeadAccessWhere(context),
    },
  };
}

/**
 * Finds a lead visible to this tenant user. Returning the same 404 for a
 * missing, cross-tenant, and unassigned lead avoids disclosing its existence.
 */
export async function findAccessibleLeadOrThrow(
  context: LeadAccessContext,
  leadId: string
): Promise<Lead> {
  const lead = await prisma.lead.findFirst({
    where: buildLeadAccessWhere(context, leadId),
  });

  if (!lead) {
    throw new AppError("Lead not found", 404);
  }

  return lead;
}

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
      organizationId,
      id: leadId,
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
}, client: LeadActivityClient = prisma) {
  return client.leadActivity.create({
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
}, client: LeadNotificationClient = prisma) {
  return createNotification({
    organizationId: data.organizationId,
    userId: data.userId,
    title: "New Lead Assigned",
    message: `${data.leadName} has been assigned to you.`,
    type: NotificationType.LEAD_ASSIGNED,
    entityType: NotificationEntity.LEAD,
    entityId: data.leadId,
  }, client);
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
}, client: LeadNotificationClient = prisma) {
  return createNotification({
    organizationId: data.organizationId,
    userId: data.userId,
    title: "Lead Status Updated",
    message: `${data.leadName} status changed to ${data.status}.`,
    type: NotificationType.STATUS_CHANGED,
    entityType: NotificationEntity.LEAD,
    entityId: data.leadId,
  }, client);
}

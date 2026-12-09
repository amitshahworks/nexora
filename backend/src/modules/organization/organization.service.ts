/**
 * Handles platform-level organization management business logic.
 *
 * Organization operations are restricted to Super Admin routes. This service
 * creates and manages customer organizations while preserving tenant isolation,
 * enforcing unique organization slugs, and creating the first organization
 * administrator inside a transaction.
 */

import bcrypt from "bcrypt";
import { Plan, Prisma, Role } from "@prisma/client";

import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import { generateSlug } from "../../utils/slug";

import {
  CreateOrganizationInput,
  GetOrganizationsQuery,
  UpdateOrganizationInput,
  UpdateOrganizationStatusInput,
} from "./organization.types";


import {
  buildPaginationMeta,
  getPagination,
} from "../../utils/pagination";

import { BCRYPT_ROUNDS } from "../../config/security";

export class OrganizationService {
  /**
   * Returns paginated organizations for the platform admin.
   *
   * Search and filters are applied at the platform level because Super Admins
   * manage all organizations across the Nexora platform.
   */
  async getOrganizations(query: GetOrganizationsQuery) {
    const { page, limit, skip } = getPagination(query);

    const where: Prisma.OrganizationWhereInput = {};

    if (query.search) {
      where.OR = [
        {
          name: {
            contains: query.search,
            mode: "insensitive",
          },
        },
        {
          slug: {
            contains: query.search,
            mode: "insensitive",
          },
        },
      ];
    }

    if (query.plan) {
      if (!Object.values(Plan).includes(query.plan)) {
        throw new AppError("Invalid plan filter", 400);
      }
      where.plan = query.plan;
    }

    if (query.isActive === "true") {
      where.isActive = true;
    }

    if (query.isActive === "false") {
      where.isActive = false;
    }

    const total = await prisma.organization.count({
      where,
    });

    const organizations = await prisma.organization.findMany({
      where,
      skip,
      take: limit,

      select: {
        id: true,
        name: true,
        slug: true,
        plan: true,
        creationSource: true,
        subscriptionManagement: true,
        subscriptionStatus: true,
        currentPeriodEnd: true,
        complimentaryExpiresAt: true,
        customMaxLeads: true,
        customMaxUsers: true,
        customFeatures: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,

        _count: {
          select: {
            users: true,
            leads: true,
          },
        },
      },

      orderBy: {
        createdAt: "desc",
      },
    });

    return {
      organizations,
      pagination: buildPaginationMeta(total, page, limit),
    };
  }

  /**
   * Returns detailed organization information.
   *
   * Includes organization users and aggregate counts so the Super Admin can
   * inspect customer accounts without accessing tenant CRM records directly.
   */
  async getOrganizationById(organizationId: string) {
    const organization = await prisma.organization.findUnique({
      where: {
        id: organizationId,
      },

      select: {
        id: true,
        name: true,
        slug: true,
        plan: true,
        creationSource: true,
        subscriptionManagement: true,
        subscriptionStatus: true,
        currentPeriodStart: true,
        currentPeriodEnd: true,
        complimentaryExpiresAt: true,
        cancelAtPeriodEnd: true,
        cancelledAt: true,
        customMaxLeads: true,
        customMaxUsers: true,
        customFeatures: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,

        users: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
            isActive: true,
            createdAt: true,
          },

          orderBy: {
            createdAt: "asc",
          },
        },

        _count: {
          select: {
            users: true,
            leads: true,
            followUps: true,
            notifications: true,
          },
        },
      },
    });

    if (!organization) {
      throw new AppError("Organization not found", 404);
    }

    return organization;
  }

  /**
   * Creates a new organization and its first admin user.
   *
   * Organization creation and admin creation are executed in one transaction so
   * the database never contains an organization without its owner account.
   */
  async createOrganization(data: CreateOrganizationInput, createdById?: string) {
    const {
      organizationName,
      adminName,
      adminEmail,
      adminPassword,
      plan = Plan.FREE,
      isComplimentary = false,
      complimentaryExpiresAt,
      customMaxLeads = null,
      customMaxUsers = null,
      customFeatures = null,
      reason,
    } = data;

    const existingAdmin = await prisma.user.findUnique({
      where: {
        email: adminEmail,
      },
    });

    if (existingAdmin) {
      throw new AppError("Admin email already registered", 400);
    }

    const existingOrganization = await prisma.organization.findFirst({
      where: {
        name: {
          equals: organizationName,
          mode: "insensitive",
        },
      },
    });

    if (existingOrganization) {
      throw new AppError("Organization already exists", 400);
    }

    const slug = await this.generateUniqueOrganizationSlug(organizationName);

    const hashedPassword = await bcrypt.hash(adminPassword, BCRYPT_ROUNDS);
    const subscriptionStatus =
      isComplimentary && plan !== Plan.FREE
        ? "COMPLIMENTARY"
        : plan === Plan.FREE
          ? "FREE"
          : "ACTIVE";

    const parsedComplimentaryExpiry = complimentaryExpiresAt
      ? new Date(complimentaryExpiresAt)
      : null;

    const result = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: organizationName,
          slug,
          plan,
          creationSource: "SUPER_ADMIN",
          subscriptionManagement: "SUPER_ADMIN_MANAGED",
          subscriptionStatus,
          complimentaryExpiresAt: parsedComplimentaryExpiry,
          currentPeriodStart: plan === Plan.FREE ? null : new Date(),
          customMaxLeads,
          customMaxUsers,
          customFeatures:
            customFeatures === null
              ? Prisma.DbNull
              : (customFeatures as Prisma.InputJsonValue),
          isActive: true,
        },
      });

      const admin = await tx.user.create({
        data: {
          organizationId: organization.id,
          name: adminName,
          email: adminEmail,
          password: hashedPassword,
          role: Role.ADMIN,
        },

        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      await tx.subscriptionAuditLog.create({
        data: {
          organizationId: organization.id,
          changedById: createdById || null,
          action:
            subscriptionStatus === "COMPLIMENTARY"
              ? "COMPLIMENTARY_GRANTED"
              : "PLAN_ASSIGNED",
          previousPlan: null,
          newPlan: plan,
          previousStatus: null,
          newStatus: subscriptionStatus,
          reason:
            reason?.trim() ||
            "Initial organization plan assigned by Super Admin.",
        },
      });

      return {
        organization,
        admin,
      };
    });

    return result;
  }

  /**
   * Updates organization profile fields controlled by the platform.
   */
  async updateOrganization(
    organizationId: string,
    data: UpdateOrganizationInput,
    changedById?: string
  ) {
    const organization = await prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
    });

    if (!organization) {
      throw new AppError("Organization not found", 404);
    }

    const hasSubscriptionMutation =
      data.plan !== undefined ||
      data.subscriptionStatus !== undefined ||
      data.isComplimentary !== undefined ||
      data.complimentaryExpiresAt !== undefined ||
      data.currentPeriodEnd !== undefined ||
      data.customMaxLeads !== undefined ||
      data.customMaxUsers !== undefined ||
      data.customFeatures !== undefined;

    const nextPlan = data.plan ?? organization.plan;
    const isComplimentary = data.isComplimentary;
    const nextStatus =
      data.subscriptionStatus ??
      (isComplimentary === true && nextPlan !== Plan.FREE
        ? "COMPLIMENTARY"
        : isComplimentary === false && nextPlan !== Plan.FREE
          ? "ACTIVE"
          : data.plan !== undefined
            ? nextPlan === Plan.FREE
              ? "FREE"
              : organization.subscriptionStatus === "COMPLIMENTARY"
                ? "COMPLIMENTARY"
                : "ACTIVE"
            : organization.subscriptionStatus);

    const updatedOrganization = await prisma.$transaction(async (tx) => {
      const updated = await tx.organization.update({
        where: {
          id: organizationId,
        },

        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(hasSubscriptionMutation
            ? {
                plan: nextPlan,
                subscriptionManagement: "SUPER_ADMIN_MANAGED",
                subscriptionStatus: nextStatus,
                ...(data.complimentaryExpiresAt !== undefined
                  ? {
                      complimentaryExpiresAt: data.complimentaryExpiresAt
                        ? new Date(data.complimentaryExpiresAt)
                        : null,
                    }
                  : {}),
                ...(data.currentPeriodEnd !== undefined
                  ? {
                      currentPeriodEnd: data.currentPeriodEnd
                        ? new Date(data.currentPeriodEnd)
                        : null,
                    }
                  : {}),
                ...(data.customMaxLeads !== undefined
                  ? { customMaxLeads: data.customMaxLeads }
                  : {}),
                ...(data.customMaxUsers !== undefined
                  ? { customMaxUsers: data.customMaxUsers }
                  : {}),
                ...(data.customFeatures !== undefined
                  ? {
                      customFeatures:
                        data.customFeatures === null
                          ? Prisma.DbNull
                          : (data.customFeatures as Prisma.InputJsonValue),
                    }
                  : {}),
              }
            : {}),
        },

        select: {
          id: true,
          name: true,
          slug: true,
          plan: true,
          creationSource: true,
          subscriptionManagement: true,
          subscriptionStatus: true,
          currentPeriodEnd: true,
          complimentaryExpiresAt: true,
          customMaxLeads: true,
          customMaxUsers: true,
          customFeatures: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (hasSubscriptionMutation) {
        await tx.subscriptionAuditLog.create({
          data: {
            organizationId,
            changedById: changedById || null,
            action:
              nextStatus === "COMPLIMENTARY"
                ? "COMPLIMENTARY_GRANTED"
                : data.plan !== undefined && data.plan !== organization.plan
                  ? "PLAN_ASSIGNED"
                  : "LIMITS_UPDATED",
            previousPlan: organization.plan,
            newPlan: nextPlan,
            previousStatus: organization.subscriptionStatus,
            newStatus: nextStatus,
            reason:
              data.reason?.trim() ||
              "Organization plan or limits updated by Super Admin.",
          },
        });
      }

      return updated;
    });

    return updatedOrganization;
  }

  /**
   * Activates or suspends an organization.
   */
  async updateOrganizationStatus(
    organizationId: string,
    data: UpdateOrganizationStatusInput,
    changedById?: string
  ) {
    const organization = await prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
    });

    if (!organization) {
      throw new AppError("Organization not found", 404);
    }

    const updatedOrganization = await prisma.$transaction(async (tx) => {
      const updated = await tx.organization.update({
        where: {
          id: organizationId,
        },

        data: {
          isActive: data.isActive,
        },

        select: {
          id: true,
          name: true,
          slug: true,
          plan: true,
          subscriptionStatus: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      });

      if (
        "subscriptionAuditLog" in tx &&
        tx.subscriptionAuditLog &&
        typeof tx.subscriptionAuditLog.create === "function"
      ) {
        await tx.subscriptionAuditLog.create({
          data: {
            organizationId,
            changedById: changedById || null,
            action: data.isActive ? "STATUS_RESTORED" : "STATUS_SUSPENDED",
            previousPlan: organization.plan,
            newPlan: organization.plan,
            previousStatus: organization.subscriptionStatus,
            newStatus: organization.subscriptionStatus,
            reason: data.isActive
              ? "Organization access restored by Super Admin."
              : "Organization access suspended by Super Admin.",
          },
        });
      }

      return updated;
    });

    return updatedOrganization;
  }

  /**
   * Generates a unique organization slug.
   *
   * The string normalization remains in the shared slug utility, while database
   * uniqueness checks stay in the service because they require persistence
   * access and belong to organization creation business logic.
   */
  private async generateUniqueOrganizationSlug(
    organizationName: string
  ): Promise<string> {
    const baseSlug = generateSlug(organizationName);

    if (!baseSlug) {
      throw new AppError("Organization name must contain valid characters", 400);
    }

    let slug = baseSlug;
    let suffix = 2;

    while (
      await prisma.organization.findUnique({
        where: {
          slug,
        },
      })
    ) {
      slug = `${baseSlug}-${suffix}`;
      suffix++;
    }

    return slug;
  }
}
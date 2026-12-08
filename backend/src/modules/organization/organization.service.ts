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
  async createOrganization(data: CreateOrganizationInput) {
    const {
      organizationName,
      adminName,
      adminEmail,
      adminPassword,
      plan = Plan.FREE,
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

    const result = await prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: organizationName,
          slug,
          plan,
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

      return {
        organization,
        admin,
      };
    });

    return result;
  }

  /**
   * Updates organization profile fields controlled by the platform.
   *
   * Slug changes are intentionally not exposed here to avoid breaking existing
   * URLs, references, or future integrations that depend on the organization
   * slug as a stable identifier.
   */
  async updateOrganization(
    organizationId: string,
    data: UpdateOrganizationInput
  ) {
    const organization = await prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
    });

    if (!organization) {
      throw new AppError("Organization not found", 404);
    }

    const updatedOrganization = await prisma.organization.update({
      where: {
        id: organizationId,
      },

      data: {
        name: data.name,
        plan: data.plan,
      },

      select: {
        id: true,
        name: true,
        slug: true,
        plan: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return updatedOrganization;
  }

  /**
   * Activates or suspends an organization.
   *
   * Suspending an organization disables access at the organization level. Login
   * enforcement should also check this flag so users from suspended customers
   * cannot continue using the CRM.
   */
  async updateOrganizationStatus(
    organizationId: string,
    data: UpdateOrganizationStatusInput
  ) {
    const organization = await prisma.organization.findUnique({
      where: {
        id: organizationId,
      },
    });

    if (!organization) {
      throw new AppError("Organization not found", 404);
    }

    const updatedOrganization = await prisma.organization.update({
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
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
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
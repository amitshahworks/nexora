/**
 * Provides platform-wide dashboard analytics for NEXORA Super Admins.
 *
 * Unlike the organization dashboard service, this service intentionally
 * operates across tenant boundaries. Access must therefore remain restricted
 * to authenticated platform Super Admin users.
 */

import {
  Plan,
} from "@prisma/client";

import {
  prisma,
} from "../../config/prisma";

export class PlatformDashboardService {
  /**
   * Returns the primary platform statistics displayed on the Super Admin
   * dashboard.
   *
   * Organization users exclude platform-level Super Admin accounts because
   * they do not belong to a tenant workspace.
   */
  async getSummary() {
    const [
      totalOrganizations,
      activeOrganizations,
      inactiveOrganizations,
      totalPlatformUsers,
      totalLeads,
      freeOrganizations,
      proOrganizations,
      enterpriseOrganizations,
    ] = await Promise.all([
      prisma.organization.count(),

      prisma.organization.count({
        where: {
          isActive: true,
        },
      }),

      prisma.organization.count({
        where: {
          isActive: false,
        },
      }),

      prisma.user.count({
        where: {
          organizationId: {
            not: null,
          },

          isActive: true,
        },
      }),

      prisma.lead.count(),

      prisma.organization.count({
        where: {
          plan: Plan.FREE,
        },
      }),

      prisma.organization.count({
        where: {
          plan: Plan.PRO,
        },
      }),

      prisma.organization.count({
        where: {
          plan: Plan.ENTERPRISE,
        },
      }),
    ]);

    return {
      organizations: {
        total:
          totalOrganizations,

        active:
          activeOrganizations,

        inactive:
          inactiveOrganizations,
      },

      users: {
        total:
          totalPlatformUsers,
      },

      leads: {
        total:
          totalLeads,
      },

      plans: {
        free:
          freeOrganizations,

        pro:
          proOrganizations,

        enterprise:
          enterpriseOrganizations,
      },
    };
  }

  /**
   * Returns the most recently created tenant organizations for the platform
   * dashboard overview.
   */
  async getRecentOrganizations() {
    return prisma.organization.findMany({
      orderBy: {
        createdAt: "desc",
      },

      take: 5,

      select: {
        id: true,
        name: true,
        slug: true,
        plan: true,
        isActive: true,
        createdAt: true,

        _count: {
          select: {
            users: true,
            leads: true,
          },
        },
      },
    });
  }

  /**
 * Returns recent platform-level events derived from organization and user
 * creation records.
 *
 * This feed intentionally includes only events that can be verified from the
 * existing database schema. Plan changes, status changes, and deletions
 * require a dedicated platform audit-log model.
 */
async getRecentActivity() {
  const [
    recentOrganizations,
    recentUsers,
  ] = await Promise.all([
    prisma.organization.findMany({
      orderBy: {
        createdAt: "desc",
      },

      take: 10,

      select: {
        id: true,
        name: true,
        createdAt: true,
      },
    }),

    prisma.user.findMany({
      where: {
        organizationId: {
          not: null,
        },
      },

      orderBy: {
        createdAt: "desc",
      },

      take: 10,

      select: {
        id: true,
        name: true,
        role: true,
        createdAt: true,

        organization: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    }),
  ]);

  const organizationEvents =
    recentOrganizations.map(
      (organization) => ({
        id: `organization-${organization.id}`,
        type:
          "ORGANIZATION_CREATED" as const,
        title:
          "Organization created",
        description:
          `${organization.name} was added to the NEXORA platform.`,
        createdAt:
          organization.createdAt,

        organization: {
          id:
            organization.id,
          name:
            organization.name,
        },

        user: null,
      })
    );

  const userEvents =
    recentUsers.map(
      (user) => ({
        id:
          `user-${user.id}`,
        type:
          "USER_CREATED" as const,
        title:
          "Organization user created",
        description:
          `${user.name} joined ${
            user.organization?.name ??
            "an organization"
          } as ${user.role}.`,
        createdAt:
          user.createdAt,

        organization:
          user.organization,

        user: {
          id:
            user.id,
          name:
            user.name,
          role:
            user.role,
        },
      })
    );

  return [
    ...organizationEvents,
    ...userEvents,
  ]
    .sort(
      (first, second) =>
        second.createdAt.getTime() -
        first.createdAt.getTime()
    )
    .slice(0, 10);
}


/**
 * Returns verifiable runtime health information for the Super Admin dashboard.
 *
 * Database connectivity is checked with a lightweight query. API uptime and
 * environment details come directly from the running Node.js process.
 */
async getSystemHealth() {
  const checkedAt =
    new Date();

  let databaseStatus:
    | "HEALTHY"
    | "UNAVAILABLE" =
    "HEALTHY";

  try {
    await prisma.$queryRaw`
      SELECT 1
    `;
  } catch (error) {
    databaseStatus =
      "UNAVAILABLE";

    console.error(
      "Platform health database check failed",
      error
    );
  }

  const uptimeSeconds =
    Math.floor(
      process.uptime()
    );

  const overallStatus =
    databaseStatus ===
    "HEALTHY"
      ? "HEALTHY"
      : "DEGRADED";

  return {
    overallStatus,

    services: {
      api: {
        status:
          "HEALTHY",
        message:
          "NEXORA API is online",
      },

      database: {
        status:
          databaseStatus,

        message:
          databaseStatus ===
          "HEALTHY"
            ? "PostgreSQL connection is available"
            : "PostgreSQL connection is unavailable",
      },
    },

    runtime: {
      environment:
        process.env.NODE_ENV ??
        "development",

      uptimeSeconds,

      nodeVersion:
        process.version,

      checkedAt:
        checkedAt.toISOString(),
    },
  };
}
}
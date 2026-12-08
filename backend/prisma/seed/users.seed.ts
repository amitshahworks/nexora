/**
 * Seeds platform and organization users for the development database.
 *
 * The seed creates one platform Super Admin and realistic organization users
 * for testing RBAC, tenant isolation, dashboards, lead assignment, and user
 * management flows.
 */

import { randomBytes } from "node:crypto";
import { PrismaClient, Role } from "@prisma/client";

import { hashPassword } from "./helpers";

type SeedOrganization = {
  id: string;
  name: string;
  slug: string;
};

type SeedOrganizations = Record<string, SeedOrganization>;

function getSeedPassword(envKey: string): string {
  const configured =
    process.env[envKey]?.trim() ||
    process.env.SEED_DEFAULT_PASSWORD?.trim();
  if (configured && configured.length >= 8) {
    return configured;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error(
      `${envKey} or SEED_DEFAULT_PASSWORD must be configured when seeding.`
    );
  }

  // Generate an ephemeral local-dev password if no env override was supplied.
  return randomBytes(16).toString("hex");
}

async function createSeedUser(
  prisma: PrismaClient,
  data: {
    organizationId?: string | null;
    name: string;
    email: string;
    password: string;
    role: Role;
  }
) {
  return prisma.user.upsert({
    where: { email: data.email },
    update: {},
    create: {
      organizationId: data.organizationId ?? null,
      name: data.name,
      email: data.email,
      password: await hashPassword(data.password),
      role: data.role,
    },
  });
}

export async function seedUsers(
  prisma: PrismaClient,
  organizations: SeedOrganizations
) {
  const superAdminPassword = getSeedPassword("SEED_SUPER_ADMIN_PASSWORD");
  const defaultPassword = getSeedPassword("SEED_DEFAULT_PASSWORD");

  const superAdmin = await createSeedUser(prisma, {
    organizationId: null,
    name: "Super Admin",
    email: "superadmin@nexora.ai",
    password: superAdminPassword,
    role: Role.SUPER_ADMIN,
  });

  const nexoraUniversity = organizations["nexora-university"];
  const brightFuture = organizations["bright-future-institute"];
  const globalTech = organizations["global-tech-academy"];

  const nexoraAdmin = await createSeedUser(prisma, {
    organizationId: nexoraUniversity.id,
    name: "Nexora University Admin",
    email: "admin@nexorauniversity.edu",
    password: defaultPassword,
    role: Role.ADMIN,
  });

  const nexoraCounselor1 = await createSeedUser(prisma, {
    organizationId: nexoraUniversity.id,
    name: "Rahul Patel",
    email: "rahul@nexorauniversity.edu",
    password: defaultPassword,
    role: Role.COUNSELOR,
  });

  const nexoraCounselor2 = await createSeedUser(prisma, {
    organizationId: nexoraUniversity.id,
    name: "Sneha Shah",
    email: "sneha@nexorauniversity.edu",
    password: defaultPassword,
    role: Role.COUNSELOR,
  });

  const nexoraViewer = await createSeedUser(prisma, {
    organizationId: nexoraUniversity.id,
    name: "Nexora Viewer",
    email: "viewer@nexorauniversity.edu",
    password: defaultPassword,
    role: Role.VIEWER,
  });

  const brightAdmin = await createSeedUser(prisma, {
    organizationId: brightFuture.id,
    name: "Bright Future Admin",
    email: "admin@brightfuture.edu",
    password: defaultPassword,
    role: Role.ADMIN,
  });

  const brightCounselor1 = await createSeedUser(prisma, {
    organizationId: brightFuture.id,
    name: "Priya Sharma",
    email: "priya@brightfuture.edu",
    password: defaultPassword,
    role: Role.COUNSELOR,
  });

  const brightCounselor2 = await createSeedUser(prisma, {
    organizationId: brightFuture.id,
    name: "Jay Mehta",
    email: "jay@brightfuture.edu",
    password: defaultPassword,
    role: Role.COUNSELOR,
  });

  const brightViewer = await createSeedUser(prisma, {
    organizationId: brightFuture.id,
    name: "Bright Future Viewer",
    email: "viewer@brightfuture.edu",
    password: defaultPassword,
    role: Role.VIEWER,
  });

  const globalAdmin = await createSeedUser(prisma, {
    organizationId: globalTech.id,
    name: "Global Tech Admin",
    email: "admin@globaltech.edu",
    password: defaultPassword,
    role: Role.ADMIN,
  });

  const globalCounselor1 = await createSeedUser(prisma, {
    organizationId: globalTech.id,
    name: "Riya Joshi",
    email: "riya@globaltech.edu",
    password: defaultPassword,
    role: Role.COUNSELOR,
  });

  const globalCounselor2 = await createSeedUser(prisma, {
    organizationId: globalTech.id,
    name: "Amit Verma",
    email: "amit@globaltech.edu",
    password: defaultPassword,
    role: Role.COUNSELOR,
  });

  const globalViewer = await createSeedUser(prisma, {
    organizationId: globalTech.id,
    name: "Global Tech Viewer",
    email: "viewer@globaltech.edu",
    password: defaultPassword,
    role: Role.VIEWER,
  });

  return {
    superAdmin,

    nexora: {
      admin: nexoraAdmin,
      counselors: [nexoraCounselor1, nexoraCounselor2],
      viewer: nexoraViewer,
    },

    brightFuture: {
      admin: brightAdmin,
      counselors: [brightCounselor1, brightCounselor2],
      viewer: brightViewer,
    },

    globalTech: {
      admin: globalAdmin,
      counselors: [globalCounselor1, globalCounselor2],
      viewer: globalViewer,
    },
  };
}
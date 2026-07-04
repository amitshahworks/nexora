import {
  PrismaClient,
  Role,
} from "@prisma/client";

import {
  DEFAULT_PASSWORD,
} from "./constants";

import {
  hashPassword,
} from "./helpers";

export async function seedUsers(
  prisma: PrismaClient,
  organizations: any
) {
  const password =
    await hashPassword(DEFAULT_PASSWORD);

  // ------------------------
  // Super Admin
  // ------------------------

  const superAdmin =
    await prisma.user.upsert({
      where: {
        email: "superadmin@nexora.com",
      },

      update: {},

      create: {
        organizationId:
          organizations["nexora-demo"].id,

        name: "Super Admin",

        email:
          "superadmin@nexora.com",

        password,

        role: Role.SUPER_ADMIN,
      },
    });

  // helper

  async function createUser(
    organizationId: string,
    name: string,
    email: string,
    role: Role
  ) {
    return prisma.user.upsert({
      where: {
        email,
      },

      update: {},

      create: {
        organizationId,
        name,
        email,
        password,
        role,
      },
    });
  }

  // ------------------------
  // Nexora Demo
  // ------------------------

  const nexoraAdmin =
    await createUser(
      organizations["nexora-demo"].id,
      "Nexora Admin",
      "admin@nexora.com",
      Role.ADMIN
    );

  const nexoraCounselor1 =
    await createUser(
      organizations["nexora-demo"].id,
      "Rahul Patel",
      "rahul@nexora.com",
      Role.COUNSELOR
    );

  const nexoraCounselor2 =
    await createUser(
      organizations["nexora-demo"].id,
      "Sneha Shah",
      "sneha@nexora.com",
      Role.COUNSELOR
    );

  const nexoraCounselor3 =
    await createUser(
      organizations["nexora-demo"].id,
      "Karan Mehta",
      "karan@nexora.com",
      Role.COUNSELOR
    );

  const nexoraViewer =
    await createUser(
      organizations["nexora-demo"].id,
      "Viewer",
      "viewer@nexora.com",
      Role.VIEWER
    );

  // ------------------------
  // ABC Institute
  // ------------------------

  const abcAdmin =
    await createUser(
      organizations["abc-institute"].id,
      "ABC Admin",
      "admin@abc.com",
      Role.ADMIN
    );

  const abcCounselor1 =
    await createUser(
      organizations["abc-institute"].id,
      "Priya Patel",
      "priya@abc.com",
      Role.COUNSELOR
    );

  const abcCounselor2 =
    await createUser(
      organizations["abc-institute"].id,
      "Jay Patel",
      "jay@abc.com",
      Role.COUNSELOR
    );

  const abcCounselor3 =
    await createUser(
      organizations["abc-institute"].id,
      "Neha Shah",
      "neha@abc.com",
      Role.COUNSELOR
    );

  const abcViewer =
    await createUser(
      organizations["abc-institute"].id,
      "ABC Viewer",
      "viewer@abc.com",
      Role.VIEWER
    );

  // ------------------------
  // XYZ Academy
  // ------------------------

  const xyzAdmin =
    await createUser(
      organizations["xyz-academy"].id,
      "XYZ Admin",
      "admin@xyz.com",
      Role.ADMIN
    );

  const xyzCounselor1 =
    await createUser(
      organizations["xyz-academy"].id,
      "Riya Sharma",
      "riya@xyz.com",
      Role.COUNSELOR
    );

  const xyzCounselor2 =
    await createUser(
      organizations["xyz-academy"].id,
      "Amit Joshi",
      "amit@xyz.com",
      Role.COUNSELOR
    );

  const xyzCounselor3 =
    await createUser(
      organizations["xyz-academy"].id,
      "Pooja Mehta",
      "pooja@xyz.com",
      Role.COUNSELOR
    );

  const xyzViewer =
    await createUser(
      organizations["xyz-academy"].id,
      "XYZ Viewer",
      "viewer@xyz.com",
      Role.VIEWER
    );

  return {
    superAdmin,

    nexora: {
      admin: nexoraAdmin,
      counselors: [
        nexoraCounselor1,
        nexoraCounselor2,
        nexoraCounselor3,
      ],
      viewer: nexoraViewer,
    },

    abc: {
      admin: abcAdmin,
      counselors: [
        abcCounselor1,
        abcCounselor2,
        abcCounselor3,
      ],
      viewer: abcViewer,
    },

    xyz: {
      admin: xyzAdmin,
      counselors: [
        xyzCounselor1,
        xyzCounselor2,
        xyzCounselor3,
      ],
      viewer: xyzViewer,
    },
  };
}
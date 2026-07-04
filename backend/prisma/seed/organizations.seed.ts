import { PrismaClient } from "@prisma/client";

import { ORGANIZATIONS } from "./constants";

export async function seedOrganizations(
  prisma: PrismaClient
) {
  const result: any = {};

  for (const org of ORGANIZATIONS) {
    const organization =
      await prisma.organization.upsert({
        where: {
          slug: org.slug,
        },

        update: {},

        create: {
          name: org.name,
          slug: org.slug,
        },
      });

    result[org.slug] = organization;
  }

  return result;
}
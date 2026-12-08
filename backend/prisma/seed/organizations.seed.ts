/**
 * Seeds organizations for the development environment.
 *
 * Organization names are converted into URL-friendly slugs using the same
 * helper used by the production application. This keeps development data
 * consistent with real registration behavior.
 */

import { PrismaClient } from "@prisma/client";

import { ORGANIZATIONS } from "./constants";
import { generateSlug } from "../../src/utils/slug";

type SeedOrganization = {
  id: string;
  name: string;
  slug: string;
};

export async function seedOrganizations(
  prisma: PrismaClient
): Promise<Record<string, SeedOrganization>> {
  const result: Record<string, SeedOrganization> = {};

  for (const organization of ORGANIZATIONS) {
    const slug = generateSlug(organization.name);

    const createdOrganization =
      await prisma.organization.upsert({
        where: { slug },
        update: {},
        create: {
          name: organization.name,
          slug,
        },
      });

    result[slug] = {
      id: createdOrganization.id,
      name: createdOrganization.name,
      slug: createdOrganization.slug,
    };
  }

  return result;
}
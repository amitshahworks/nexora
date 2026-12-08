/**
 * Database seed entry point.
 *
 * Seeds the application in dependency order so that related records
 * can be created using previously seeded data.
 *
 * Order:
 * 1. Organizations
 * 2. Users
 * 3. Leads
 * 4. Follow-ups
 * 5. Notifications
 */

import { PrismaClient } from "@prisma/client";

import { seedOrganizations } from "./seed/organizations.seed";
import { seedUsers } from "./seed/users.seed";
import { seedLeads } from "./seed/leads.seed";
import { seedFollowups } from "./seed/followups.seed";
import { seedNotifications } from "./seed/notifications.seed";

const prisma = new PrismaClient();

async function main(): Promise<void> {
  if (
    process.env.NODE_ENV === "production" &&
    process.env.ALLOW_PRODUCTION_SEED !== "true"
  ) {
    throw new Error(
      "Database seeding is blocked in production. Set ALLOW_PRODUCTION_SEED=true only for intentional non-production seeding."
    );
  }

  console.log("🌱 Starting Nexora database seed...");

  const organizations = await seedOrganizations(prisma);

  const users = await seedUsers(
    prisma,
    organizations
  );

  const existingLeadCount = await prisma.lead.count();
  if (existingLeadCount > 0) {
    console.log("ℹ️ Existing CRM data detected; skipping duplicate lead/follow-up/notification seed.");
    console.log("✅ Database seeding completed successfully.");
    return;
  }

  const leads = await seedLeads(
    prisma,
    organizations,
    users
  );

  const followups = await seedFollowups(
    prisma,
    organizations,
    users,
    leads
  );

  await seedNotifications(
    prisma,
    organizations,
    users,
    followups
  );

  console.log("✅ Database seeding completed successfully.");
}

main()
  .catch((error) => {
    console.error("❌ Database seeding failed.");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
import { PrismaClient } from "@prisma/client";

import { seedOrganizations } from "./seed/organizations.seed";
import { seedUsers } from "./seed/users.seed";
import { seedLeads } from "./seed/leads.seed";
import { seedFollowups } from "./seed/followups.seed";
import { seedNotifications } from "./seed/notifications.seed";

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding Nexora...");

  const organizations =
    await seedOrganizations(prisma);

  const users =
    await seedUsers(
      prisma,
      organizations
    );

  const leads =
    await seedLeads(
      prisma,
      organizations,
      users
    );

  const followups =
    await seedFollowups(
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

  console.log("✅ Database seeded.");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
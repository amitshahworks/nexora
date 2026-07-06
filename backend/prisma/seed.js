"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const organizations_seed_1 = require("./seed/organizations.seed");
const users_seed_1 = require("./seed/users.seed");
const leads_seed_1 = require("./seed/leads.seed");
const followups_seed_1 = require("./seed/followups.seed");
const notifications_seed_1 = require("./seed/notifications.seed");
const prisma = new client_1.PrismaClient();
async function main() {
    console.log("🌱 Starting Nexora database seed...");
    const organizations = await (0, organizations_seed_1.seedOrganizations)(prisma);
    const users = await (0, users_seed_1.seedUsers)(prisma, organizations);
    const leads = await (0, leads_seed_1.seedLeads)(prisma, organizations, users);
    const followups = await (0, followups_seed_1.seedFollowups)(prisma, organizations, users, leads);
    await (0, notifications_seed_1.seedNotifications)(prisma, organizations, users, followups);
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
//# sourceMappingURL=seed.js.map
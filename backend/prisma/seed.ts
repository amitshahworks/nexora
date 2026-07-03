import {
  PrismaClient,
  Role,
  NotificationType,
  NotificationEntity,
} from "@prisma/client";

import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  // Organization
  const organization = await prisma.organization.create({
  data: {
    name: "Nexora Demo",
    slug: "nexora-demo",
  },
});

  // Users
  const password = await bcrypt.hash("Admin@123", 10);
  const superAdmin = await prisma.user.create({
  data: {
    organizationId: organization.id,
    name: "Super Admin",
    email: "superadmin@nexora.com",
    password,
    role: Role.SUPER_ADMIN,
  },
});
const admin = await prisma.user.create({
  data: {
    organizationId: organization.id,
    name: "Admin User",
    email: "admin@nexora.com",
    password,
    role: Role.ADMIN,
  },
});
const counselor = await prisma.user.create({
  data: {
    organizationId: organization.id,
    name: "Counselor",
    email: "counselor@nexora.com",
    password,
    role: Role.COUNSELOR,
  },
});
const viewer = await prisma.user.create({
  data: {
    organizationId: organization.id,
    name: "Viewer",
    email: "viewer@nexora.com",
    password,
    role: Role.VIEWER,
  },
});

  // Lead
  const lead1 = await prisma.lead.create({
  data: {
    organizationId: organization.id,
    assignedToId: counselor.id,

    name: "Rahul Sharma",
    email: "rahul@gmail.com",
    phone: "9999999999",

    source: "Website",
  },
});

  // Followup
  const followup = await prisma.followUp.create({
  data: {
    organizationId: organization.id,

    leadId: lead1.id,

    userId: counselor.id,

    title: "Call Student",

    dueDate: new Date(),
  },
});

  // Notification
  await prisma.notification.create({
  data: {
    organizationId: organization.id,

    userId: counselor.id,

    title: "Follow Up Due",

    message: "Follow up due for Rahul Sharma",

    type: NotificationType.FOLLOWUP_DUE,

    entityType: NotificationEntity.FOLLOWUP,

    entityId: followup.id,
  },
});
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
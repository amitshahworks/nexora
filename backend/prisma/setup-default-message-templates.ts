/**
 * Creates default WhatsApp message templates for every active organization.
 *
 * Existing templates with the same organization and name are updated instead
 * of duplicated, so this script can be run safely multiple times.
 */

import {
  CommunicationChannel,
  MessageTemplateCategory,
  PrismaClient,
  Role,
} from "@prisma/client";

const prisma =
  new PrismaClient();

const defaultTemplates = [
  {
    name:
      "Admission Welcome Message",

    category:
      MessageTemplateCategory.WELCOME,

    content:
      "Hello {{leadName}}, thank you for your interest in {{organizationName}}. {{counselorName}} will contact you shortly.",
  },

  {
    name:
      "Follow-up Reminder",

    category:
      MessageTemplateCategory.FOLLOW_UP,

    content:
      "Hello {{leadName}}, this is a reminder from {{organizationName}} regarding your admission enquiry. Please let us know a convenient time to connect.",
  },

  {
    name:
      "Document Reminder",

    category:
      MessageTemplateCategory.DOCUMENT,

    content:
      "Hello {{leadName}}, please complete your pending document submission for {{organizationName}}. Contact {{counselorName}} if you need assistance.",
  },

  {
    name:
      "Admission Confirmation",

    category:
      MessageTemplateCategory.ADMISSION,

    content:
      "Congratulations {{leadName}}! Your admission process with {{organizationName}} has been completed successfully.",
  },
];

async function getTemplateCreator(
  organizationId: string
) {
  const admin =
    await prisma.user.findFirst({
      where: {
        organizationId,
        isActive: true,
        role: Role.ADMIN,
      },

      orderBy: {
        createdAt: "asc",
      },

      select: {
        id: true,
      },
    });

  if (admin) {
    return admin;
  }

  return prisma.user.findFirst({
    where: {
      organizationId,
      isActive: true,
      role: Role.COUNSELOR,
    },

    orderBy: {
      createdAt: "asc",
    },

    select: {
      id: true,
    },
  });
}

async function main() {
  const organizations =
    await prisma.organization.findMany({
      where: {
        isActive: true,
      },

      select: {
        id: true,
        name: true,
      },
    });

  if (
    organizations.length ===
    0
  ) {
    console.log(
      "No active organizations found."
    );

    return;
  }

  for (
    const organization
    of organizations
  ) {
    const creator =
      await getTemplateCreator(
        organization.id
      );

    if (!creator) {
      console.warn(
        `Skipped ${organization.name}: no active Admin or Counselor found.`
      );

      continue;
    }

    for (
      const template
      of defaultTemplates
    ) {
      const existing =
        await prisma.messageTemplate.findFirst({
          where: {
            organizationId:
              organization.id,

            name: {
              equals:
                template.name,

              mode:
                "insensitive",
            },
          },

          select: {
            id: true,
          },
        });

      if (existing) {
        await prisma.messageTemplate.update({
          where: {
            id:
              existing.id,
          },

          data: {
            category:
              template.category,

            channel:
              CommunicationChannel.WHATSAPP,

            content:
              template.content,

            isActive:
              true,
          },
        });

        continue;
      }

      await prisma.messageTemplate.create({
        data: {
          organizationId:
            organization.id,

          createdById:
            creator.id,

          name:
            template.name,

          category:
            template.category,

          channel:
            CommunicationChannel.WHATSAPP,

          content:
            template.content,

          isActive:
            true,
        },
      });
    }

    console.log(
      `Configured default message templates for ${organization.name}.`
    );
  }

  console.log(
    "Default message templates configured successfully."
  );
}

main()
  .catch((error) => {
    console.error(
      "Failed to configure default message templates",
      error
    );

    process.exitCode =
      1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
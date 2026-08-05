/**
 * Configures default mock communication providers for active organizations.
 *
 * Mock providers allow WhatsApp and voice communication flows to be developed,
 * tested, and demonstrated without external provider credentials or costs.
 */

import {
  CommunicationChannel,
  CommunicationProviderType,
  PrismaClient,
} from "@prisma/client";

const prisma =
  new PrismaClient();

async function configureProvider(
  organizationId: string,
  organizationName: string,
  channel: CommunicationChannel
) {
  const providerName =
    channel ===
    CommunicationChannel.WHATSAPP
      ? "Mock WhatsApp"
      : "Mock Voice";

  /*
   * Keep only one default provider per organization and channel.
   */
  await prisma.communicationProvider.updateMany({
    where: {
      organizationId,
      channel,
      isDefault: true,
    },

    data: {
      isDefault: false,
    },
  });

  const existingProvider =
    await prisma.communicationProvider.findFirst({
      where: {
        organizationId,
        channel,
        provider:
          CommunicationProviderType.MOCK,
        name:
          providerName,
      },
    });

  if (existingProvider) {
    const updatedProvider =
      await prisma.communicationProvider.update({
        where: {
          id:
            existingProvider.id,
        },

        data: {
          isActive: true,
          isDefault: true,

          encryptedConfig: {
            simulated: true,
            organizationName,
          },
        },
      });

    return updatedProvider;
  }

  return prisma.communicationProvider.create({
    data: {
      organizationId,

      name:
        providerName,

      channel,

      provider:
        CommunicationProviderType.MOCK,

      isActive: true,

      isDefault: true,

      encryptedConfig: {
        simulated: true,
        organizationName,
      },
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
    const whatsappProvider =
      await configureProvider(
        organization.id,
        organization.name,
        CommunicationChannel.WHATSAPP
      );

    const voiceProvider =
      await configureProvider(
        organization.id,
        organization.name,
        CommunicationChannel.VOICE
      );

    console.log(
      `Configured communication providers for ${organization.name}:`,
      {
        whatsapp:
          whatsappProvider.name,

        voice:
          voiceProvider.name,
      }
    );
  }

  console.log(
    "Mock communication providers configured successfully."
  );
}

main()
  .catch((error) => {
    console.error(
      "Failed to configure mock communication providers",
      error
    );

    process.exitCode =
      1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
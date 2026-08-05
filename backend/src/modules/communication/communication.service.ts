/**
 * Provides tenant-isolated communication operations.
 *
 * This service is the single business-layer entry point for outbound
 * WhatsApp messages and voice calls. Controllers, automation rules, and
 * schedulers must use this service instead of calling provider adapters
 * directly.
 */

import {
  CommunicationChannel,
  CommunicationDirection,
  CommunicationProviderType,
  CommunicationStatus,
  Prisma,
} from "@prisma/client";

import {
  prisma,
} from "../../config/prisma";

import {
  AppError,
} from "../../utils/app-error";

import {
  CommunicationProviderFactory,
} from "./communication-provider.factory";

interface BaseCommunicationInput {
  organizationId: string;
  leadId: string;
  userId: string;
}

export interface SendWhatsAppMessageInput
  extends BaseCommunicationInput {
  content: string;
}

export interface InitiateVoiceCallInput
  extends BaseCommunicationInput {
  purpose?: string;
}

interface CreateCommunicationLogInput {
  organizationId: string;
  leadId: string;
  userId: string;
  providerId: string;
  channel: CommunicationChannel;
  provider: CommunicationProviderType;
  content?: string;
  metadata?: Prisma.InputJsonValue;
}

interface MarkLogSuccessfulInput {
  logId: string;
  status: CommunicationStatus;
  providerReference: string;
  metadata?: Record<
    string,
    unknown
  >;
}

export class CommunicationService {
  /**
   * Sends an outbound WhatsApp message through the configured provider.
   *
   * The lead and acting user are verified against the authenticated
   * organization before any provider request is attempted.
   */
  async sendWhatsAppMessage(
    input: SendWhatsAppMessageInput
  ) {
    const content =
      input.content.trim();

    if (!content) {
      throw new AppError(
        "Message content is required",
        400
      );
    }

    const {
      lead,
      user,
    } =
      await this.validateCommunicationContext(
        input.organizationId,
        input.leadId,
        input.userId
      );

    if (!lead.phone.trim()) {
      throw new AppError(
        "Lead phone number is required",
        400
      );
    }

    const provider =
      await this.getActiveProvider(
        input.organizationId,
        CommunicationChannel.WHATSAPP
      );

    const log =
      await this.createCommunicationLog({
        organizationId:
          input.organizationId,
        leadId:
          input.leadId,
        userId:
          input.userId,
        providerId:
          provider.id,
        channel:
          CommunicationChannel.WHATSAPP,
        provider:
          provider.provider,
        content,
        metadata: {
          recipient:
            lead.phone,
          leadName:
            lead.name,
          initiatedBy:
            user.name,
        },
      });

    try {
      await prisma.communicationLog.update({
        where: {
          id: log.id,
        },

        data: {
          status:
            CommunicationStatus.PROCESSING,
        },
      });

      const adapter =
        CommunicationProviderFactory.create(
          provider.provider
        );

      const result =
        await adapter.sendMessage({
          to: lead.phone,
          content,
        });

      return await this.markLogAsSuccessful({
        logId: log.id,
        status:
          result.status,
        providerReference:
          result.providerReference,
        metadata:
          result.metadata,
      });
    } catch (error) {
      await this.markLogAsFailed(
        log.id,
        error
      );

      throw new AppError(
        "Failed to send WhatsApp message",
        502
      );
    }
  }

  /**
   * Initiates an outbound voice call through the configured provider.
   *
   * Voice calling currently works through the mock provider foundation.
   * Real provider adapters will be added in later implementation phases.
   */
  async initiateVoiceCall(
    input: InitiateVoiceCallInput
  ) {
    const {
      lead,
      user,
    } =
      await this.validateCommunicationContext(
        input.organizationId,
        input.leadId,
        input.userId
      );

    if (!lead.phone.trim()) {
      throw new AppError(
        "Lead phone number is required",
        400
      );
    }

    const provider =
      await this.getActiveProvider(
        input.organizationId,
        CommunicationChannel.VOICE
      );

    const purpose =
      input.purpose?.trim() ||
      "Outbound lead call";

    const log =
      await this.createCommunicationLog({
        organizationId:
          input.organizationId,
        leadId:
          input.leadId,
        userId:
          input.userId,
        providerId:
          provider.id,
        channel:
          CommunicationChannel.VOICE,
        provider:
          provider.provider,
        content:
          purpose,
        metadata: {
          recipient:
            lead.phone,
          leadName:
            lead.name,
          initiatedBy:
            user.name,
        },
      });

    try {
      await prisma.communicationLog.update({
        where: {
          id: log.id,
        },

        data: {
          status:
            CommunicationStatus.PROCESSING,
        },
      });

      const adapter =
        CommunicationProviderFactory.create(
          provider.provider
        );

      const result =
        await adapter.initiateCall({
          to: lead.phone,
          purpose,
        });

      return await this.markLogAsSuccessful({
        logId: log.id,
        status:
          result.status,
        providerReference:
          result.providerReference,
        metadata:
          result.metadata,
      });
    } catch (error) {
      await this.markLogAsFailed(
        log.id,
        error
      );

      throw new AppError(
        "Failed to initiate voice call",
        502
      );
    }
  }

  /**
 * Returns the communication timeline for a lead.
 *
 * The timeline is tenant-isolated and includes the acting user and
 * provider information for each communication entry.
 */
async getLeadCommunicationLogs(
  organizationId: string,
  leadId: string
) {
  const lead =
    await prisma.lead.findFirst({
      where: {
        id: leadId,
        organizationId,
      },

      select: {
        id: true,
      },
    });

  if (!lead) {
    throw new AppError(
      "Lead not found",
      404
    );
  }

  return prisma.communicationLog.findMany({
    where: {
      organizationId,
      leadId,
    },

    select: {
      id: true,
      channel: true,
      direction: true,
      status: true,
      provider: true,
      providerReference: true,
      content: true,
      metadata: true,
      errorMessage: true,
      sentAt: true,
      deliveredAt: true,
      failedAt: true,
      createdAt: true,
      updatedAt: true,

      user: {
        select: {
          id: true,
          name: true,
          role: true,
        },
      },

      communicationProvider: {
        select: {
          id: true,
          name: true,
          provider: true,
          channel: true,
        },
      },
    },

    orderBy: {
      createdAt: "desc",
    },
  });
}

  /**
   * Finds the active provider configured for an organization and channel.
   *
   * Default providers are preferred. The most recently updated active
   * provider is used as a fallback when no default is configured.
   */
  private async getActiveProvider(
    organizationId: string,
    channel: CommunicationChannel
  ) {
    const provider =
      await prisma.communicationProvider.findFirst({
        where: {
          organizationId,
          channel,
          isActive: true,
        },

        orderBy: [
          {
            isDefault:
              "desc",
          },
          {
            updatedAt:
              "desc",
          },
        ],
      });

    if (!provider) {
      const channelLabel =
        channel ===
        CommunicationChannel.WHATSAPP
          ? "WhatsApp"
          : "voice";

      throw new AppError(
        `No active ${channelLabel} provider configured`,
        400
      );
    }

    return provider;
  }

  /**
   * Creates the durable QUEUED log before communicating with a provider.
   *
   * This guarantees that both successful and failed attempts remain
   * auditable.
   */
  private async createCommunicationLog(
    input: CreateCommunicationLogInput
  ) {
    return prisma.communicationLog.create({
      data: {
        organizationId:
          input.organizationId,

        leadId:
          input.leadId,

        userId:
          input.userId,

        providerId:
          input.providerId,

        channel:
          input.channel,

        direction:
          CommunicationDirection.OUTBOUND,

        status:
          CommunicationStatus.QUEUED,

        provider:
          input.provider,

        content:
          input.content,

        metadata:
          input.metadata,
      },
    });
  }

  /**
   * Marks an outbound attempt with the status returned by the provider.
   */
  private async markLogAsSuccessful(
    input: MarkLogSuccessfulInput
  ) {
    const completedAt =
      new Date();

    const isDelivered =
      input.status ===
      CommunicationStatus.DELIVERED;

    return prisma.communicationLog.update({
      where: {
        id: input.logId,
      },

      data: {
        status:
          input.status,

        providerReference:
          input.providerReference,

        metadata:
          input.metadata
            ? (
                input.metadata as Prisma.InputJsonValue
              )
            : undefined,

        sentAt:
          input.status ===
            CommunicationStatus.SENT ||
          input.status ===
            CommunicationStatus.DELIVERED
            ? completedAt
            : undefined,

        deliveredAt:
          isDelivered
            ? completedAt
            : undefined,

        errorMessage:
          null,

        failedAt:
          null,
      },
    });
  }

  /**
   * Marks a provider attempt as failed while preserving a safe error message.
   */
  private async markLogAsFailed(
    logId: string,
    error: unknown
  ) {
    const errorMessage =
      this.getErrorMessage(
        error
      );

    return prisma.communicationLog.update({
      where: {
        id: logId,
      },

      data: {
        status:
          CommunicationStatus.FAILED,

        errorMessage,

        failedAt:
          new Date(),
      },
    });
  }

  /**
   * Verifies that the acting user and lead both belong to the same tenant.
   */
  private async validateCommunicationContext(
    organizationId: string,
    leadId: string,
    userId: string
  ) {
    const organization =
      await prisma.organization.findFirst({
        where: {
          id:
            organizationId,
          isActive:
            true,
        },

        select: {
          id: true,
        },
      });

    if (!organization) {
      throw new AppError(
        "Active organization not found",
        404
      );
    }

    const [
      lead,
      user,
    ] =
      await Promise.all([
        prisma.lead.findFirst({
          where: {
            id:
              leadId,
            organizationId,
          },

          select: {
            id: true,
            name: true,
            phone: true,
            assignedToId:
              true,
          },
        }),

        prisma.user.findFirst({
          where: {
            id:
              userId,
            organizationId,
            isActive:
              true,
          },

          select: {
            id: true,
            name: true,
            role: true,
          },
        }),
      ]);

    if (!lead) {
      throw new AppError(
        "Lead not found",
        404
      );
    }

    if (!user) {
      throw new AppError(
        "Active organization user not found",
        403
      );
    }

    return {
      lead,
      user,
    };
  }

  /**
   * Converts unknown provider errors into a safe log message.
   */
  private getErrorMessage(
    error: unknown
  ) {
    if (
      error instanceof Error
    ) {
      return error.message.slice(
        0,
        1000
      );
    }

    return "Unknown communication provider error";
  }
}
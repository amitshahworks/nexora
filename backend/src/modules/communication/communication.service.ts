/**
 * Provides tenant-isolated communication operations.
 *
 * This service is the single business-layer entry point for outbound
 * WhatsApp messages and voice calls. Controllers, automation rules, and
 * schedulers must use this service instead of calling provider adapters
 * directly.
 */

import { createHmac, timingSafeEqual } from "node:crypto";
import {
  ActivityType,
  CommunicationChannel,
  CommunicationDirection,
  CommunicationProviderType,
  CommunicationStatus,
  FollowUpStatus,
  LeadStage,
  LeadStatus,
  Prisma,
  Role,
} from "@prisma/client";
import {
  type ConversationTurnEntry,
  generateAiAdmissionCallPlan,
  generateAiConversationTurn,
  summarizeAiConversation,
} from "./ai-calling.service";
import {
  buildTwilioGatherTwiml,
  buildTwilioHangupTwiml,
  isTwilioTrialTemplateUrl,
  verifyTwilioRequestSignature,
} from "./providers/twilio-communication.provider";

import {
  prisma,
} from "../../config/prisma";

import {
  AppError,
} from "../../utils/app-error";

import {
  decryptProviderConfig,
  encryptProviderConfig,
  extractSafeProviderHints,
} from "./communication-crypto";
import {
  CommunicationProviderFactory,
} from "./communication-provider.factory";
import {
  buildLeadAccessWhere,
  findAccessibleLeadOrThrow,
  LeadAccessContext,
} from "../lead/lead.helper";

function resolvePublicBackendUrl(fallbackOrigin?: string): string | undefined {
  const configured =
    process.env.BACKEND_PUBLIC_URL?.trim() ||
    process.env.RENDER_EXTERNAL_URL?.trim() ||
    fallbackOrigin?.trim();
  return configured ? configured.replace(/\/+$/, "") : undefined;
}

function getVoiceCallbackSecret(): string {
  const secret =
    process.env.TWILIO_WEBHOOK_SECRET?.trim() ||
    process.env.COMMUNICATION_ENCRYPTION_KEY?.trim() ||
    process.env.JWT_SECRET?.trim();
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") {
    throw new AppError("Voice callback signing secret is not configured", 500);
  }
  return "nexora-dev-voice-callback-secret";
}

export function signVoiceCallbackToken(
  logId: string,
  organizationId: string
): string {
  return createHmac("sha256", getVoiceCallbackSecret())
    .update(`${logId}:${organizationId}`)
    .digest("hex");
}

export function verifyVoiceCallbackToken(
  logId: string,
  organizationId: string,
  providedSig: string | undefined
): boolean {
  if (!providedSig) return false;
  const expected = signVoiceCallbackToken(logId, organizationId);
  const actualBuf = Buffer.from(providedSig, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (actualBuf.length !== expectedBuf.length) return false;
  return timingSafeEqual(actualBuf, expectedBuf);
}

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
  publicBaseUrl?: string;
}

interface CreateCommunicationLogInput {
  organizationId: string;
  leadId: string;
  userId: string;
  providerId: string;
  channel: CommunicationChannel;
  provider: CommunicationProviderType;
  direction?: CommunicationDirection;
  content?: string;
  metadata?: Prisma.InputJsonValue;
}

interface MarkLogSuccessfulInput {
  logId: string;
  status: CommunicationStatus;
  providerReference: string;
  existingMetadata?: Record<string, unknown> | null;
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

      const providerConfig = decryptProviderConfig(
        provider.encryptedConfig
      );

      const result =
        await adapter.sendMessage({
          to: lead.phone,
          content,
          config: providerConfig,
        });

      return await this.markLogAsSuccessful({
        logId: log.id,
        status:
          result.status,
        providerReference:
          result.providerReference,
        existingMetadata:
          log.metadata as Record<string, unknown> | null,
        metadata: {
          ...result.metadata,
          providerType: provider.provider,
        },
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
      organization,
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

    const providerConfig = decryptProviderConfig(
      provider.encryptedConfig
    );

    const purpose =
      input.purpose?.trim() ||
      "Admission enquiry & counseling call";

    const aiPlan = await generateAiAdmissionCallPlan({
      leadName: lead.name,
      leadEmail: lead.email,
      leadSource: lead.source,
      leadStatus: lead.status,
      leadStage: lead.stage,
      recentNotes: [
        ...(lead.notes ? [lead.notes] : []),
        ...lead.LeadNotes.map((n) => n.note),
      ],
      organizationName: organization.name,
      counselorName: user.name,
      purpose,
      config: providerConfig,
    });

    const initialConversation: ConversationTurnEntry[] = [
      {
        speaker: "AI",
        text: aiPlan.openingGreeting,
        timestamp: new Date().toISOString(),
      },
    ];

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
          aiPowered: true,
          aiProvider: aiPlan.aiProvider,
          aiSimulated: aiPlan.aiSimulated,
          aiOpeningGreeting: aiPlan.openingGreeting,
          aiScript: aiPlan.script,
          aiTalkingPoints: aiPlan.talkingPoints,
          suggestedFollowUpAction: aiPlan.suggestedFollowUpAction,
          recommendedStage: aiPlan.recommendedStage,
          leadStageAtCall: lead.stage,
          turnCount: 1,
          conversationHistory: initialConversation,
          admissionContext: {
            source: lead.source,
            status: lead.status,
            recentNotesCount:
              (lead.notes ? 1 : 0) + lead.LeadNotes.length,
          },
        } as unknown as Prisma.InputJsonValue,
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

      const publicBaseUrl = resolvePublicBackendUrl(input.publicBaseUrl);
      const callbackSig = signVoiceCallbackToken(log.id, input.organizationId);
      const explicitConfiguredTwimlUrl =
        (typeof providerConfig?.twimlUrl === "string" &&
          providerConfig.twimlUrl.trim()) ||
        process.env.TWILIO_VOICE_TWIML_URL?.trim();
      const useTrialTemplate =
        provider.provider === CommunicationProviderType.TWILIO &&
        isTwilioTrialTemplateUrl(explicitConfiguredTwimlUrl);
      const twoWayVoiceUrl = useTrialTemplate
        ? explicitConfiguredTwimlUrl
        : provider.provider === CommunicationProviderType.TWILIO && publicBaseUrl
          ? `${publicBaseUrl}/api/communications/voice/twiml?logId=${encodeURIComponent(
              log.id
            )}&sig=${encodeURIComponent(callbackSig)}`
          : undefined;
      const statusCallbackUrl =
        provider.provider === CommunicationProviderType.TWILIO && publicBaseUrl
          ? `${publicBaseUrl}/api/communications/webhooks/twilio?logId=${encodeURIComponent(
              log.id
            )}&sig=${encodeURIComponent(callbackSig)}`
          : undefined;

      if (
        provider.provider === CommunicationProviderType.TWILIO &&
        !twoWayVoiceUrl &&
        !providerConfig?.twimlUrl &&
        !process.env.TWILIO_VOICE_TWIML_URL
      ) {
        throw new AppError(
          "Public HTTPS callback URL is required for Twilio two-way voice calls",
          400
        );
      }

      const result =
        await adapter.initiateCall({
          to: lead.phone,
          purpose: aiPlan.script,
          twimlUrl: twoWayVoiceUrl,
          statusCallbackUrl,
          config: providerConfig,
        });

      const updatedLog = await this.markLogAsSuccessful({
        logId: log.id,
        status:
          result.status,
        providerReference:
          result.providerReference,
        existingMetadata:
          log.metadata as Record<string, unknown> | null,
        metadata: {
          ...result.metadata,
          providerType: provider.provider,
          aiPowered: true,
          aiProvider: aiPlan.aiProvider,
          aiSimulated: aiPlan.aiSimulated,
          trialTemplateMode: useTrialTemplate,
          twoWayVoiceConfigured:
            !useTrialTemplate &&
            Boolean(
              twoWayVoiceUrl ||
                providerConfig?.twimlUrl ||
                process.env.TWILIO_VOICE_TWIML_URL
            ),
        },
      });

      await prisma.leadActivity.create({
        data: {
          organizationId: input.organizationId,
          leadId: lead.id,
          userId: user.id,
          type: ActivityType.UPDATED,
          message: `AI admission call initiated (${aiPlan.aiProvider}${
            aiPlan.aiSimulated ? ", simulated" : ""
          }) for: ${purpose}`,
        },
      });

      return updatedLog;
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
  context: LeadAccessContext,
  leadId: string
) {
  await findAccessibleLeadOrThrow(context, leadId);

  return prisma.communicationLog.findMany({
    where: {
      organizationId: context.organizationId,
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
   * Lists configured communication providers for an organization without
   * exposing encrypted credentials.
   */
  async getProviders(organizationId: string) {
    const providers = await prisma.communicationProvider.findMany({
      where: { organizationId },
      orderBy: [
        { channel: "asc" },
        { isDefault: "desc" },
        { updatedAt: "desc" },
      ],
    });

    return providers.map((provider) => ({
      id: provider.id,
      name: provider.name,
      channel: provider.channel,
      provider: provider.provider,
      isDefault: provider.isDefault,
      isActive: provider.isActive,
      hasConfig: Boolean(provider.encryptedConfig),
      hints: extractSafeProviderHints(provider.encryptedConfig),
      createdAt: provider.createdAt,
      updatedAt: provider.updatedAt,
    }));
  }

  /**
   * Creates a new communication provider with encrypted credentials.
   */
  async createProvider(
    organizationId: string,
    input: {
      name: string;
      channel: CommunicationChannel;
      provider: CommunicationProviderType;
      isDefault?: boolean;
      isActive?: boolean;
      config?: Record<string, unknown>;
    }
  ) {
    if (
      input.provider === CommunicationProviderType.META &&
      input.channel === CommunicationChannel.VOICE
    ) {
      throw new AppError("Meta provider only supports WHATSAPP channel", 400);
    }

    const existing = await prisma.communicationProvider.findFirst({
      where: {
        organizationId,
        channel: input.channel,
        provider: input.provider,
        name: input.name,
      },
    });

    if (existing) {
      throw new AppError(
        "A provider with this name, channel, and type already exists",
        409
      );
    }

    const hints: Record<string, string> = {};
    if (input.config) {
      for (const key of ["phoneNumberId", "fromNumber", "whatsappFrom", "accountSid"]) {
        const val = input.config[key];
        if (typeof val === "string" && val.trim()) {
          hints[key] =
            key === "accountSid"
              ? `${val.slice(0, 6)}...${val.slice(-4)}`
              : val.trim();
        }
      }
    }

    const encryptedConfig =
      input.config && Object.keys(input.config).length > 0
        ? (encryptProviderConfig(input.config, hints) as unknown as Prisma.InputJsonValue)
        : input.provider === CommunicationProviderType.MOCK
          ? ({ simulated: true } as Prisma.InputJsonValue)
          : undefined;

    const created = await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.communicationProvider.updateMany({
          where: {
            organizationId,
            channel: input.channel,
            isDefault: true,
          },
          data: { isDefault: false },
        });
      }

      return tx.communicationProvider.create({
        data: {
          organizationId,
          name: input.name,
          channel: input.channel,
          provider: input.provider,
          isDefault: input.isDefault ?? false,
          isActive: input.isActive ?? true,
          encryptedConfig,
        },
      });
    });

    return {
      id: created.id,
      name: created.name,
      channel: created.channel,
      provider: created.provider,
      isDefault: created.isDefault,
      isActive: created.isActive,
      hasConfig: Boolean(created.encryptedConfig),
      hints: extractSafeProviderHints(created.encryptedConfig),
      createdAt: created.createdAt,
      updatedAt: created.updatedAt,
    };
  }

  /**
   * Updates an organization's communication provider settings or credentials.
   */
  async updateProvider(
    organizationId: string,
    providerId: string,
    input: {
      name?: string;
      isDefault?: boolean;
      isActive?: boolean;
      config?: Record<string, unknown>;
    }
  ) {
    const existing = await prisma.communicationProvider.findFirst({
      where: {
        id: providerId,
        organizationId,
      },
    });

    if (!existing) {
      throw new AppError("Communication provider not found", 404);
    }

    let encryptedConfigUpdate: Prisma.InputJsonValue | undefined;
    if (input.config && Object.keys(input.config).length > 0) {
      const mergedConfig = {
        ...decryptProviderConfig(existing.encryptedConfig),
        ...input.config,
      };
      const hints: Record<string, string> = {};
      for (const key of ["phoneNumberId", "fromNumber", "whatsappFrom", "accountSid"]) {
        const val = mergedConfig[key];
        if (typeof val === "string" && val.trim()) {
          hints[key] =
            key === "accountSid"
              ? `${val.slice(0, 6)}...${val.slice(-4)}`
              : val.trim();
        }
      }
      encryptedConfigUpdate = encryptProviderConfig(
        mergedConfig,
        hints
      ) as unknown as Prisma.InputJsonValue;
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (input.isDefault) {
        await tx.communicationProvider.updateMany({
          where: {
            organizationId,
            channel: existing.channel,
            isDefault: true,
            id: { not: existing.id },
          },
          data: { isDefault: false },
        });
      }

      return tx.communicationProvider.update({
        where: { id: existing.id },
        data: {
          name: input.name,
          isDefault: input.isDefault,
          isActive: input.isActive,
          ...(encryptedConfigUpdate ? { encryptedConfig: encryptedConfigUpdate } : {}),
        },
      });
    });

    return {
      id: updated.id,
      name: updated.name,
      channel: updated.channel,
      provider: updated.provider,
      isDefault: updated.isDefault,
      isActive: updated.isActive,
      hasConfig: Boolean(updated.encryptedConfig),
      hints: extractSafeProviderHints(updated.encryptedConfig),
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };
  }

  /**
   * Deletes an organization's communication provider configuration.
   */
  async deleteProvider(organizationId: string, providerId: string) {
    const existing = await prisma.communicationProvider.findFirst({
      where: { id: providerId, organizationId },
      select: { id: true },
    });

    if (!existing) {
      throw new AppError("Communication provider not found", 404);
    }

    await prisma.communicationProvider.delete({
      where: { id: existing.id },
    });

    return { message: "Communication provider deleted successfully" };
  }

  /**
   * Handles each interactive Twilio Voice <Gather input="speech"> turn cleanly,
   * including inbound Twilio trial/production calls authenticated by X-Twilio-Signature.
   */
  async handleTwilioVoiceTurn(input: {
    logId?: string;
    sig?: string;
    twilioSignature?: string;
    requestUrl?: string;
    rawBody?: Record<string, unknown>;
    webhookSecretHeader?: string;
    publicBaseUrl?: string;
    speechResult?: string;
    digits?: string;
    callSid?: string;
    fromPhone?: string;
    toPhone?: string;
  }): Promise<string> {
    if (!input.logId) {
      const inboundAuthorized = await this.verifyTwilioWebhookAuth({
        twilioSignature: input.twilioSignature,
        requestUrl: input.requestUrl,
        rawBody: input.rawBody,
        webhookSecretHeader: input.webhookSecretHeader,
      });
      if (!inboundAuthorized) {
        throw new AppError("Unauthorized voice callback", 401);
      }
      return this.handleInboundTwilioVoiceTurn(input);
    }

    const log = await prisma.communicationLog.findUnique({
      where: { id: input.logId },
      include: {
        organization: { select: { id: true, name: true } },
        user: { select: { id: true, name: true } },
        communicationProvider: { select: { encryptedConfig: true } },
        lead: {
          select: {
            id: true,
            name: true,
            phone: true,
            status: true,
            stage: true,
            assignedToId: true,
            notes: true,
            LeadNotes: {
              orderBy: { createdAt: "desc" },
              take: 3,
              select: { note: true },
            },
          },
        },
      },
    });

    if (!log || !log.leadId || !log.lead) {
      throw new AppError("Voice communication log not found", 404);
    }

    const signedQueryValid = verifyVoiceCallbackToken(
      log.id,
      log.organizationId,
      input.sig
    );
    const twilioSigValid = signedQueryValid
      ? true
      : await this.verifyTwilioWebhookAuth({
          twilioSignature: input.twilioSignature,
          requestUrl: input.requestUrl,
          rawBody: input.rawBody,
          webhookSecretHeader: input.webhookSecretHeader,
        });

    if (!signedQueryValid && !twilioSigValid) {
      throw new AppError("Unauthorized voice callback", 401);
    }

    const publicBaseUrl = resolvePublicBackendUrl(input.publicBaseUrl);
    const sig = signVoiceCallbackToken(log.id, log.organizationId);
    const actionUrl = `${publicBaseUrl ?? ""}/api/communications/voice/twiml?logId=${encodeURIComponent(
      log.id
    )}&sig=${encodeURIComponent(sig)}`;

    const existingMetadata =
      log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata)
        ? (log.metadata as Record<string, unknown>)
        : {};

    const history: ConversationTurnEntry[] = Array.isArray(
      existingMetadata.conversationHistory
    )
      ? (existingMetadata.conversationHistory as ConversationTurnEntry[])
      : [];

    const studentSpeech = input.speechResult?.trim() || input.digits?.trim() || "";

    // Initial answered turn: speak opening AI admission greeting and gather student's reply.
    if (!studentSpeech) {
      const greeting =
        typeof existingMetadata.aiOpeningGreeting === "string" &&
        existingMetadata.aiOpeningGreeting.trim()
          ? existingMetadata.aiOpeningGreeting.trim()
          : `Hello ${log.lead.name}, this is the AI Admissions Assistant from ${log.organization.name}.`;
      const prompt = `${greeting} I am calling regarding ${
        log.content || "your admission enquiry"
      }. How can I help you with your application or fee details today?`;

      return buildTwilioGatherTwiml({
        promptText: prompt,
        actionUrl,
      });
    }

    const providerConfig = decryptProviderConfig(
      log.communicationProvider?.encryptedConfig
    );
    const nextHistory: ConversationTurnEntry[] = [
      ...history,
      {
        speaker: "STUDENT",
        text: studentSpeech,
        timestamp: new Date().toISOString(),
      },
    ];
    const currentTurn =
      typeof existingMetadata.turnCount === "number"
        ? existingMetadata.turnCount + 1
        : nextHistory.length;

    const turnResult = await generateAiConversationTurn({
      leadName: log.lead.name,
      leadStatus: log.lead.status,
      leadStage: log.lead.stage,
      recentNotes: [
        ...(log.lead.notes ? [log.lead.notes] : []),
        ...log.lead.LeadNotes.map((n) => n.note),
      ],
      organizationName: log.organization.name,
      counselorName: log.user?.name ?? "Admissions Counselor",
      purpose: log.content || "Admission enquiry & counseling",
      studentSpeech,
      conversationHistory: nextHistory,
      turnCount: currentTurn,
      config: providerConfig,
    });

    const updatedHistory: ConversationTurnEntry[] = [
      ...nextHistory,
      {
        speaker: "AI",
        text: turnResult.replyText,
        timestamp: new Date().toISOString(),
      },
    ];

    const shouldEnd = turnResult.shouldEndCall || currentTurn >= 6;

    await prisma.communicationLog.update({
      where: { id: log.id },
      data: {
        ...(input.callSid && !log.providerReference
          ? { providerReference: input.callSid }
          : {}),
        metadata: {
          ...existingMetadata,
          aiProvider: turnResult.aiProvider,
          aiSimulated: turnResult.aiSimulated,
          turnCount: currentTurn,
          conversationHistory: updatedHistory,
          aiSummary: turnResult.summary,
        } as unknown as Prisma.InputJsonValue,
      },
    });

    if (shouldEnd) {
      const actingUserId = log.lead.assignedToId ?? log.userId;
      if (actingUserId) {
        await this.applyOutcomeToCrm({
          organizationId: log.organizationId,
          actingUserId,
          logId: log.id,
          leadId: log.leadId,
          currentLeadStage: log.lead.stage,
          assignedUserId: actingUserId,
          outcome: turnResult.detectedOutcome,
          notes: turnResult.summary,
          scheduleFollowUp: turnResult.scheduleFollowUp,
          followUpTitle: turnResult.followUpTitle,
          followUpScheduledAt: new Date(
            Date.now() + turnResult.followUpOffsetHours * 60 * 60 * 1000
          ).toISOString(),
          updateStage: turnResult.recommendedStage,
          sendWhatsAppFollowUp: turnResult.sendWhatsAppFollowUp,
          whatsAppMessage: turnResult.whatsAppFollowUpMessage,
          existingMetadata: {
            ...existingMetadata,
            aiProvider: turnResult.aiProvider,
            aiSimulated: turnResult.aiSimulated,
            turnCount: currentTurn,
            conversationHistory: updatedHistory,
            aiSummary: turnResult.summary,
          },
          deliveredAt: log.deliveredAt,
          failedAt: log.failedAt,
        });
      }

      return buildTwilioHangupTwiml(turnResult.replyText);
    }

    return buildTwilioGatherTwiml({
      promptText: turnResult.replyText,
      actionUrl,
    });
  }

  /**
   * Shared CRM outcome reconciliation for manual updates, two-way AI call end,
   * and external provider webhooks.
   */
  private async applyOutcomeToCrm(input: {
    organizationId: string;
    actingUserId: string;
    logId: string;
    leadId: string;
    currentLeadStage: LeadStage;
    assignedUserId: string;
    outcome: string;
    notes?: string;
    durationSeconds?: number;
    scheduleFollowUp?: boolean;
    followUpTitle?: string;
    followUpScheduledAt?: string;
    updateStage?: LeadStage;
    sendWhatsAppFollowUp?: boolean;
    whatsAppMessage?: string;
    existingMetadata: Record<string, unknown>;
    deliveredAt: Date | null;
    failedAt: Date | null;
  }) {
    const terminalStatus =
      input.outcome === "NO_ANSWER" || input.outcome === "BUSY"
        ? CommunicationStatus.FAILED
        : CommunicationStatus.DELIVERED;

    const updated = await prisma.$transaction(async (tx) => {
      let followUpId: string | undefined;

      if (input.scheduleFollowUp || input.followUpScheduledAt) {
        const scheduledDate = input.followUpScheduledAt
          ? new Date(input.followUpScheduledAt)
          : new Date(Date.now() + 24 * 60 * 60 * 1000);
        const followUpTitle =
          input.followUpTitle?.trim() ||
          `AI Call Follow-up (${input.outcome.replace(/_/g, " ")})`;
        const followUpNotes =
          input.notes?.trim() ||
          `Scheduled automatically after AI admission call (${input.outcome.replace(/_/g, " ")})`;

        const followUp = await tx.followUp.create({
          data: {
            organizationId: input.organizationId,
            leadId: input.leadId,
            userId: input.assignedUserId,
            dueDate: scheduledDate,
            title: followUpTitle,
            notes: followUpNotes,
            status: FollowUpStatus.PENDING,
          },
          select: { id: true },
        });
        followUpId = followUp.id;

        await tx.leadActivity.create({
          data: {
            organizationId: input.organizationId,
            leadId: input.leadId,
            userId: input.actingUserId,
            type: ActivityType.UPDATED,
            message: `Follow-up scheduled from AI call outcome: ${followUpNotes}`,
          },
        });
      }

      if (input.updateStage && input.updateStage !== input.currentLeadStage) {
        const syncedStatus =
          input.updateStage === LeadStage.ADMISSION_DONE
            ? LeadStatus.ADMISSION_DONE
            : input.updateStage === LeadStage.LOST
              ? LeadStatus.LOST
              : undefined;

        await tx.lead.update({
          where: { id: input.leadId },
          data: {
            stage: input.updateStage,
            ...(syncedStatus ? { status: syncedStatus } : {}),
          },
        });

        await tx.leadActivity.create({
          data: {
            organizationId: input.organizationId,
            leadId: input.leadId,
            userId: input.actingUserId,
            type: ActivityType.STATUS_CHANGED,
            message: `Lead stage moved to ${input.updateStage} after AI call (${input.outcome})`,
          },
        });
      }

      await tx.leadActivity.create({
        data: {
          organizationId: input.organizationId,
          leadId: input.leadId,
          userId: input.actingUserId,
          type: ActivityType.UPDATED,
          message: input.notes?.trim()
            ? `Call outcome recorded: ${input.outcome} — ${input.notes.trim()}`
            : `Call outcome recorded: ${input.outcome}`,
        },
      });

      return tx.communicationLog.update({
        where: { id: input.logId },
        data: {
          status: terminalStatus,
          deliveredAt:
            terminalStatus === CommunicationStatus.DELIVERED
              ? new Date()
              : input.deliveredAt,
          failedAt:
            terminalStatus === CommunicationStatus.FAILED
              ? new Date()
              : input.failedAt,
          metadata: {
            ...input.existingMetadata,
            outcome: input.outcome,
            ...(input.notes !== undefined ? { outcomeNotes: input.notes } : {}),
            ...(input.durationSeconds !== undefined
              ? { durationSeconds: input.durationSeconds }
              : {}),
            ...(followUpId ? { followUpId } : {}),
            ...(input.updateStage ? { updatedStage: input.updateStage } : {}),
          } as Prisma.InputJsonValue,
        },
        include: {
          user: { select: { id: true, name: true, role: true } },
          communicationProvider: {
            select: { id: true, name: true, provider: true, channel: true },
          },
        },
      });
    });

    if (input.sendWhatsAppFollowUp) {
      try {
        const defaultFollowUpText =
          input.whatsAppMessage?.trim() ||
          `Hello, thank you for your time on the admissions call (${input.outcome.replace(
            /_/g,
            " "
          )}). ${input.notes?.trim() ? input.notes.trim() : "Our counselor will keep you updated with the next steps."}`;
        await this.sendWhatsAppMessage({
          organizationId: input.organizationId,
          leadId: input.leadId,
          userId: input.actingUserId,
          content: defaultFollowUpText,
        });
      } catch {
        // Do not fail call outcome recording if WhatsApp provider is not configured.
      }
    }

    return updated;
  }

  /**
   * Records a voice call outcome on an existing communication log.
   */
  async updateCallOutcome(
    context: LeadAccessContext,
    logId: string,
    input: {
      outcome: string;
      notes?: string;
      durationSeconds?: number;
      scheduleFollowUp?: boolean;
      followUpScheduledAt?: string;
      updateStage?: LeadStage;
      sendWhatsAppFollowUp?: boolean;
      whatsAppMessage?: string;
    }
  ) {
    if (context.role !== Role.ADMIN && context.role !== Role.COUNSELOR) {
      throw new AppError("Forbidden", 403);
    }

    const log = await prisma.communicationLog.findFirst({
      where: {
        id: logId,
        organizationId: context.organizationId,
        channel: CommunicationChannel.VOICE,
        ...(context.role === Role.COUNSELOR
          ? { lead: { is: buildLeadAccessWhere(context) } }
          : {}),
      },
      include: {
        lead: {
          select: {
            id: true,
            stage: true,
            assignedToId: true,
          },
        },
      },
    });

    if (!log || !log.leadId || !log.lead) {
      throw new AppError("Voice communication log not found", 404);
    }

    const existingMetadata =
      log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata)
        ? (log.metadata as Record<string, unknown>)
        : {};

    return this.applyOutcomeToCrm({
      organizationId: context.organizationId,
      actingUserId: context.userId,
      logId: log.id,
      leadId: log.leadId,
      currentLeadStage: log.lead.stage,
      assignedUserId: log.lead.assignedToId ?? context.userId,
      outcome: input.outcome,
      notes: input.notes,
      durationSeconds: input.durationSeconds,
      scheduleFollowUp: input.scheduleFollowUp,
      followUpScheduledAt: input.followUpScheduledAt,
      updateStage: input.updateStage,
      sendWhatsAppFollowUp: input.sendWhatsAppFollowUp,
      whatsAppMessage: input.whatsAppMessage,
      existingMetadata,
      deliveredAt: log.deliveredAt,
      failedAt: log.failedAt,
    });
  }

  /**
   * Handles incoming Twilio calls (including Twilio Console Try-out-Voice Inbound Custom
   * webhooks) by matching the verified caller to a tenant lead and continuing over the
   * standard <Gather input="speech"> AI turn pipeline.
   */
  private async handleInboundTwilioVoiceTurn(input: {
    publicBaseUrl?: string;
    speechResult?: string;
    digits?: string;
    callSid?: string;
    fromPhone?: string;
    toPhone?: string;
  }): Promise<string> {
    const twilioProviders = await prisma.communicationProvider.findMany({
      where: {
        channel: CommunicationChannel.VOICE,
        provider: CommunicationProviderType.TWILIO,
        isActive: true,
      },
      orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
      include: {
        organization: { select: { id: true, name: true } },
      },
    });

    if (twilioProviders.length === 0) {
      return buildTwilioHangupTwiml(
        "Thank you for calling admissions. Voice service is currently unavailable. Goodbye."
      );
    }

    const toDigits = (input.toPhone ?? "").replace(/\D/g, "");
    const matchedProvider =
      twilioProviders.find((p) => {
        const cfg = decryptProviderConfig(p.encryptedConfig);
        const cfgFrom =
          (typeof cfg.fromNumber === "string" && cfg.fromNumber.trim()) ||
          process.env.TWILIO_FROM_NUMBER?.trim() ||
          "";
        const cfgDigits = cfgFrom.replace(/\D/g, "");
        return Boolean(toDigits && cfgDigits && cfgDigits === toDigits);
      }) ?? twilioProviders[0];

    if (input.callSid) {
      const existingLog = await prisma.communicationLog.findFirst({
        where: {
          organizationId: matchedProvider.organizationId,
          channel: CommunicationChannel.VOICE,
          provider: CommunicationProviderType.TWILIO,
          providerReference: input.callSid,
        },
        select: { id: true, organizationId: true },
      });
      if (existingLog) {
        return this.handleTwilioVoiceTurn({
          logId: existingLog.id,
          sig: signVoiceCallbackToken(existingLog.id, existingLog.organizationId),
          publicBaseUrl: input.publicBaseUrl,
          speechResult: input.speechResult,
          digits: input.digits,
          callSid: input.callSid,
        });
      }
    }

    const fromPhone = input.fromPhone?.trim() ?? "";
    const fromDigits = fromPhone.replace(/\D/g, "");
    const last10 = fromDigits.length >= 10 ? fromDigits.slice(-10) : fromDigits;

    const lead = fromDigits
      ? await prisma.lead.findFirst({
          where: {
            organizationId: matchedProvider.organizationId,
            OR: [
              { phone: fromPhone },
              ...(last10.length >= 10 ? [{ phone: { endsWith: last10 } }] : []),
            ],
          },
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            source: true,
            status: true,
            stage: true,
            assignedToId: true,
            notes: true,
            LeadNotes: {
              orderBy: { createdAt: "desc" },
              take: 3,
              select: { note: true },
            },
          },
        })
      : null;

    if (!lead) {
      return buildTwilioHangupTwiml(
        `Thank you for calling ${matchedProvider.organization.name} admissions. We could not locate a matching enquiry for your phone number. Goodbye.`
      );
    }

    const actingUser =
      (lead.assignedToId
        ? await prisma.user.findFirst({
            where: {
              id: lead.assignedToId,
              organizationId: matchedProvider.organizationId,
              isActive: true,
            },
            select: { id: true, name: true },
          })
        : null) ??
      (await prisma.user.findFirst({
        where: {
          organizationId: matchedProvider.organizationId,
          isActive: true,
          role: { in: [Role.ADMIN, Role.COUNSELOR] },
        },
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true },
      }));

    if (!actingUser) {
      return buildTwilioHangupTwiml(
        `Thank you for calling ${matchedProvider.organization.name}. Our counselors are currently unavailable. Goodbye.`
      );
    }

    const providerConfig = decryptProviderConfig(matchedProvider.encryptedConfig);
    const purpose = "Inbound AI admission enquiry call";
    const aiPlan = await generateAiAdmissionCallPlan({
      leadName: lead.name,
      leadEmail: lead.email,
      leadSource: lead.source,
      leadStatus: lead.status,
      leadStage: lead.stage,
      recentNotes: [
        ...(lead.notes ? [lead.notes] : []),
        ...lead.LeadNotes.map((n) => n.note),
      ],
      organizationName: matchedProvider.organization.name,
      counselorName: actingUser.name,
      purpose,
      config: providerConfig,
      timeoutMs: 2500,
    });

    const prompt = `${aiPlan.openingGreeting} Thank you for calling ${matchedProvider.organization.name} admissions. How can I help you with your application or fee details today?`;

    const log = await this.createCommunicationLog({
      organizationId: matchedProvider.organizationId,
      leadId: lead.id,
      userId: actingUser.id,
      providerId: matchedProvider.id,
      channel: CommunicationChannel.VOICE,
      provider: CommunicationProviderType.TWILIO,
      direction: CommunicationDirection.INBOUND,
      content: purpose,
      metadata: {
        inboundCall: true,
        callerPhone: fromPhone,
        recipient: lead.phone,
        leadName: lead.name,
        initiatedBy: actingUser.name,
        aiPowered: true,
        aiProvider: aiPlan.aiProvider,
        aiSimulated: aiPlan.aiSimulated,
        aiOpeningGreeting: aiPlan.openingGreeting,
        aiScript: aiPlan.script,
        aiTalkingPoints: aiPlan.talkingPoints,
        suggestedFollowUpAction: aiPlan.suggestedFollowUpAction,
        recommendedStage: aiPlan.recommendedStage,
        leadStageAtCall: lead.stage,
        turnCount: 1,
        twoWayVoiceConfigured: true,
        conversationHistory: [
          {
            speaker: "AI",
            text: prompt,
            timestamp: new Date().toISOString(),
          },
        ],
      } as unknown as Prisma.InputJsonValue,
    });

    if (input.callSid) {
      await prisma.communicationLog.update({
        where: { id: log.id },
        data: {
          status: CommunicationStatus.PROCESSING,
          providerReference: input.callSid,
        },
      });
    } else {
      await prisma.communicationLog.update({
        where: { id: log.id },
        data: { status: CommunicationStatus.PROCESSING },
      });
    }

    await prisma.leadActivity.create({
      data: {
        organizationId: matchedProvider.organizationId,
        leadId: lead.id,
        userId: actingUser.id,
        type: ActivityType.UPDATED,
        message: `Inbound AI admission call connected (${aiPlan.aiProvider}${
          aiPlan.aiSimulated ? ", simulated" : ""
        })`,
      },
    });

    const publicBaseUrl = resolvePublicBackendUrl(input.publicBaseUrl);
    const sig = signVoiceCallbackToken(log.id, matchedProvider.organizationId);
    const actionUrl = `${publicBaseUrl ?? ""}/api/communications/voice/twiml?logId=${encodeURIComponent(
      log.id
    )}&sig=${encodeURIComponent(sig)}`;

    return buildTwilioGatherTwiml({
      promptText: prompt,
      actionUrl,
    });
  }

  /**
   * Checks signed callback parameters for Twilio webhooks tied to a call log.
   */
  async verifyTwilioSignedCallback(logId: string, sig: string | undefined): Promise<boolean> {
    if (!logId || !sig) return false;
    const log = await prisma.communicationLog.findUnique({
      where: { id: logId },
      select: { id: true, organizationId: true },
    });
    if (!log) return false;
    return verifyVoiceCallbackToken(log.id, log.organizationId, sig);
  }

  /**
   * Authorizes Twilio webhooks using shared secret header, NEXORA signed callback query,
   * or native X-Twilio-Signature HMAC-SHA1 verification.
   */
  async verifyTwilioWebhookAuth(input: {
    logId?: string;
    sig?: string;
    twilioSignature?: string;
    requestUrl?: string;
    rawBody?: Record<string, unknown>;
    webhookSecretHeader?: string;
  }): Promise<boolean> {
    const secret = process.env.TWILIO_WEBHOOK_SECRET?.trim();
    if (secret && input.webhookSecretHeader === secret) {
      return true;
    }

    if (input.logId && (await this.verifyTwilioSignedCallback(input.logId, input.sig))) {
      return true;
    }

    if (!input.twilioSignature || !input.requestUrl) {
      return false;
    }

    const candidateTokens = new Set<string>();
    const envToken = process.env.TWILIO_AUTH_TOKEN?.trim();
    if (envToken) {
      candidateTokens.add(envToken);
    }

    try {
      const providers = await prisma.communicationProvider.findMany({
        where: {
          provider: CommunicationProviderType.TWILIO,
          isActive: true,
        },
        select: { encryptedConfig: true },
      });
      for (const p of providers) {
        const cfg = decryptProviderConfig(p.encryptedConfig);
        if (typeof cfg.authToken === "string" && cfg.authToken.trim()) {
          candidateTokens.add(cfg.authToken.trim());
        }
      }
    } catch {
      // Preserve auth checks if only env credentials are available.
    }

    for (const authToken of candidateTokens) {
      if (
        verifyTwilioRequestSignature(
          authToken,
          input.requestUrl,
          input.rawBody ?? {},
          input.twilioSignature
        )
      ) {
        return true;
      }
    }

    return false;
  }

  /**
   * Applies delivery/call status callback updates from external provider webhooks.
   */
  async handleWebhookStatusUpdate(input: {
    provider: CommunicationProviderType;
    providerReference: string;
    logId?: string;
    status: CommunicationStatus;
    errorMessage?: string;
    metadata?: Record<string, unknown>;
  }) {
    const log = await prisma.communicationLog.findFirst({
      where: input.logId
        ? { id: input.logId, provider: input.provider }
        : {
            provider: input.provider,
            providerReference: input.providerReference,
          },
      include: {
        organization: { select: { name: true } },
        communicationProvider: { select: { encryptedConfig: true } },
        lead: { select: { id: true, name: true, stage: true, assignedToId: true } },
      },
    });

    if (!log) {
      return null;
    }

    const existingMetadata =
      log.metadata && typeof log.metadata === "object" && !Array.isArray(log.metadata)
        ? (log.metadata as Record<string, unknown>)
        : {};

    const webhookRawStatus =
      typeof input.metadata?.webhookStatus === "string"
        ? input.metadata.webhookStatus.toLowerCase()
        : "";

    // If a Twilio VOICE call completes or fails without a recorded outcome yet,
    // reconcile conversation summary / missed-call follow-up automatically into CRM.
    if (
      log.channel === CommunicationChannel.VOICE &&
      log.leadId &&
      log.lead &&
      !existingMetadata.outcome &&
      (webhookRawStatus === "completed" ||
        webhookRawStatus === "no-answer" ||
        webhookRawStatus === "busy" ||
        webhookRawStatus === "failed")
    ) {
      const actingUserId = log.lead.assignedToId ?? log.userId;
      if (actingUserId) {
        if (webhookRawStatus === "completed") {
          const history: ConversationTurnEntry[] = Array.isArray(
            existingMetadata.conversationHistory
          )
            ? (existingMetadata.conversationHistory as ConversationTurnEntry[])
            : [];
          const summarized = await summarizeAiConversation({
            leadName: log.lead.name,
            leadStage: log.lead.stage,
            organizationName: log.organization?.name ?? "NEXORA",
            purpose: log.content || "Admission enquiry call",
            conversationHistory: history,
            config: decryptProviderConfig(
              log.communicationProvider?.encryptedConfig
            ),
          });
          return this.applyOutcomeToCrm({
            organizationId: log.organizationId,
            actingUserId,
            logId: log.id,
            leadId: log.leadId,
            currentLeadStage: log.lead.stage,
            assignedUserId: actingUserId,
            outcome: summarized.detectedOutcome,
            notes: summarized.summary,
            durationSeconds:
              typeof input.metadata?.durationSeconds === "number"
                ? input.metadata.durationSeconds
                : undefined,
            scheduleFollowUp: summarized.scheduleFollowUp,
            followUpTitle: summarized.followUpTitle,
            updateStage: summarized.recommendedStage,
            existingMetadata: {
              ...existingMetadata,
              ...(input.metadata ?? {}),
              aiSummary: summarized.summary,
            },
            deliveredAt: log.deliveredAt,
            failedAt: log.failedAt,
          });
        }

        const missedOutcome =
          webhookRawStatus === "busy" ? "BUSY" : "NO_ANSWER";
        return this.applyOutcomeToCrm({
          organizationId: log.organizationId,
          actingUserId,
          logId: log.id,
          leadId: log.leadId,
          currentLeadStage: log.lead.stage,
          assignedUserId: actingUserId,
          outcome: missedOutcome,
          notes: `Call ended with status: ${webhookRawStatus}`,
          scheduleFollowUp: true,
          followUpTitle: `Retry missed admission call (${missedOutcome})`,
          existingMetadata: {
            ...existingMetadata,
            ...(input.metadata ?? {}),
          },
          deliveredAt: log.deliveredAt,
          failedAt: log.failedAt,
        });
      }
    }

    const now = new Date();
    return prisma.communicationLog.update({
      where: { id: log.id },
      data: {
        status: input.status,
        sentAt:
          input.status === CommunicationStatus.SENT && !log.sentAt
            ? now
            : log.sentAt,
        deliveredAt:
          input.status === CommunicationStatus.DELIVERED ? now : log.deliveredAt,
        failedAt:
          input.status === CommunicationStatus.FAILED ? now : log.failedAt,
        errorMessage: input.errorMessage ?? log.errorMessage,
        metadata: {
          ...existingMetadata,
          ...(input.metadata ?? {}),
        } as Prisma.InputJsonValue,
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
          input.direction ?? CommunicationDirection.OUTBOUND,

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

    const mergedMetadata =
      input.existingMetadata || input.metadata
        ? ({
            ...(input.existingMetadata ?? {}),
            ...(input.metadata ?? {}),
          } as Prisma.InputJsonValue)
        : undefined;

    return prisma.communicationLog.update({
      where: {
        id: input.logId,
      },

      data: {
        status:
          input.status,

        providerReference:
          input.providerReference,

        metadata: mergedMetadata,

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
          name: true,
        },
      });

    if (!organization) {
      throw new AppError(
        "Active organization not found",
        404
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        id: userId,
        organizationId,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        role: true,
      },
    });

    if (!user) {
      throw new AppError(
        "Active organization user not found",
        403
      );
    }

    if (user.role !== Role.ADMIN && user.role !== Role.COUNSELOR) {
      throw new AppError("Forbidden", 403);
    }

    const lead = await prisma.lead.findFirst({
      where: buildLeadAccessWhere(
        {
          organizationId,
          userId,
          role: user.role,
        },
        leadId
      ),
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        source: true,
        status: true,
        stage: true,
        assignedToId: true,
        notes: true,
        LeadNotes: {
          orderBy: { createdAt: "desc" },
          take: 3,
          select: { note: true },
        },
      },
    });

    if (!lead) {
      throw new AppError("Lead not found", 404);
    }

    return {
      organization,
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

import {
  CommunicationChannel,
  CommunicationProviderType,
  LeadStage,
} from "@prisma/client";
import { z } from "zod";

export const sendWhatsAppMessageSchema = z.object({
  leadId: z.string().uuid("Lead ID must be a valid UUID"),
  content: z
    .string()
    .trim()
    .min(1, "Message content is required")
    .max(4096, "Message content is too long"),
});

export const initiateVoiceCallSchema = z.object({
  leadId: z.string().uuid("Lead ID must be a valid UUID"),
  purpose: z
    .string()
    .trim()
    .max(500, "Call purpose is too long")
    .optional(),
});

export const createProviderSchema = z.object({
  name: z.string().trim().min(2, "Provider name is required").max(80),
  channel: z.nativeEnum(CommunicationChannel),
  provider: z.nativeEnum(CommunicationProviderType),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export const updateProviderSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  isDefault: z.boolean().optional(),
  isActive: z.boolean().optional(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export const updateCallOutcomeSchema = z.object({
  outcome: z.enum([
    "ANSWERED",
    "NO_ANSWER",
    "BUSY",
    "CALLBACK_REQUESTED",
    "INTERESTED",
    "NOT_INTERESTED",
    "COMPLETED",
  ]),
  notes: z.string().trim().max(1000).optional(),
  durationSeconds: z.number().int().min(0).max(86400).optional(),
  scheduleFollowUp: z.boolean().optional(),
  followUpScheduledAt: z.string().datetime().optional(),
  updateStage: z.nativeEnum(LeadStage).optional(),
  sendWhatsAppFollowUp: z.boolean().optional(),
  whatsAppMessage: z.string().trim().max(2000).optional(),
});

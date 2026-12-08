import {
  AutomationActionType,
  AutomationTrigger,
} from "@prisma/client";
import { z } from "zod";

const actionConfigSchema = z
  .object({
    leadStatus: z.string().trim().optional(),
    leadStage: z.string().trim().optional(),
    leadSource: z.string().trim().optional(),
  })
  .optional();

export const createAutomationRuleSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Rule name must be at least 2 characters")
    .max(120, "Rule name cannot exceed 120 characters"),
  description: z.string().trim().max(500).optional(),
  trigger: z.nativeEnum(AutomationTrigger),
  actionType: z
    .nativeEnum(AutomationActionType)
    .default(AutomationActionType.SEND_WHATSAPP_TEMPLATE),
  templateId: z.string().uuid("Template ID must be a valid UUID"),
  actionConfig: actionConfigSchema,
  isActive: z.boolean().optional(),
});

export const updateAutomationRuleSchema = z
  .object({
    name: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).nullable().optional(),
    trigger: z.nativeEnum(AutomationTrigger).optional(),
    templateId: z.string().uuid().optional(),
    actionConfig: actionConfigSchema.nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

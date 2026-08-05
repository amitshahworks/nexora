import {
  z,
} from "zod";

export const sendWhatsAppMessageSchema =
  z.object({
    leadId:
      z.string().uuid(
        "Lead ID must be a valid UUID"
      ),

    content:
      z.string()
        .trim()
        .min(
          1,
          "Message content is required"
        )
        .max(
          4096,
          "Message content is too long"
        ),
  });

export const initiateVoiceCallSchema =
  z.object({
    leadId:
      z.string().uuid(
        "Lead ID must be a valid UUID"
      ),

    purpose:
      z.string()
        .trim()
        .max(
          500,
          "Call purpose is too long"
        )
        .optional(),
  });
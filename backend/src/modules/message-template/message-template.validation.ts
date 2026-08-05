import {
  CommunicationChannel,
  MessageTemplateCategory,
} from "@prisma/client";

import {
  z,
} from "zod";

export const createMessageTemplateSchema =
  z.object({
    name:
      z.string()
        .trim()
        .min(
          1,
          "Template name is required"
        )
        .max(
          120,
          "Template name is too long"
        ),

    category:
      z.nativeEnum(
        MessageTemplateCategory
      ),

    channel:
      z.nativeEnum(
        CommunicationChannel
      )
        .optional(),

    content:
      z.string()
        .trim()
        .min(
          1,
          "Template content is required"
        )
        .max(
          4096,
          "Template content is too long"
        ),
  });

export const updateMessageTemplateSchema =
  createMessageTemplateSchema
    .partial()
    .extend({
      isActive:
        z.boolean()
          .optional(),
    })
    .refine(
      (data) =>
        Object.keys(data).length >
        0,
      {
        message:
          "At least one field is required",
      }
    );
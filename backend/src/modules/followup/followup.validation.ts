import { z } from "zod";
import { FollowUpStatus } from "@prisma/client";

export const createFollowUpSchema =
  z.object({
    title: z
      .string()
      .min(2, "Title is required"),

    notes: z
      .string()
      .optional(),

    dueDate: z
      .string()
      .datetime(),
  });

export const updateFollowUpStatusSchema =
  z.object({
    status: z.nativeEnum(
      FollowUpStatus
    ),
  });

export const idParamSchema =
  z.object({
    id: z.uuid(),
  });
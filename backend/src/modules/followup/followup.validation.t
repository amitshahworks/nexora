import { z } from "zod";
import { FollowUpStatus } from "@prisma/client";

export const createFollowUpSchema =
  z.object({
    title: z.string().min(2),

    notes: z.string().optional(),

    dueDate: z.string(),
  });

export const updateFollowUpStatusSchema =
  z.object({
    status: z.nativeEnum(
      FollowUpStatus
    ),
  });
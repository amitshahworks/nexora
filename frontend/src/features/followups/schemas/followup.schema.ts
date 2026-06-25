import { z } from "zod";

export const followupSchema =
  z.object({
    title:
      z.string().min(2),

    notes:
      z.string().optional(),

    dueDate:
      z.string().min(1),
  });

export type FollowupFormData =
  z.infer<
    typeof followupSchema
  >;
import { z } from "zod";

export const createLeadSchema =
  z.object({
    name: z.string().min(2),

    phone: z.string().min(5),

    email: z.email().optional(),

    source: z.string().optional(),

    notes: z.string().optional(),

    assignedToId:
      z.string().uuid().optional(),
  });
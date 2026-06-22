import { z } from "zod";
import { LeadStatus, LeadStage } from "@prisma/client";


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

  export const updateLeadStageSchema =
  z.object({
   stage: z.nativeEnum(LeadStage),
  });

  export const assignLeadSchema =
  z.object({
    assignedToId:
      z.string().uuid(),
  });

  export const updateLeadStatusSchema =
  z.object({
    status:
      z.nativeEnum(LeadStatus),
  });

  export const createLeadNoteSchema =
  z.object({
    note: z.string().min(1),
  });

  
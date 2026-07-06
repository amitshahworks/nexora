import { z } from "zod";

import {
  LeadStage,
  LeadStatus,
} from "@prisma/client";

export const createLeadSchema =
  z.object({
    name: z.string().min(2),

    phone: z.string().min(5),

    email:
      z.email().optional(),

    source:
      z.string().optional(),

    notes:
      z.string().optional(),

    assignedToId:
      z.string().uuid().optional(),

    stage:
      z.nativeEnum(LeadStage).optional(),
  });

export const updateLeadSchema =
  z.object({
    name:
      z.string().min(2).optional(),

    phone:
      z.string().min(5).optional(),

    email:
      z.email().optional(),

    source:
      z.string().optional(),

    notes:
      z.string().optional(),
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

export const updateLeadStageSchema =
  z.object({
    stage:
      z.nativeEnum(LeadStage),
  });

export const createLeadNoteSchema =
  z.object({
    note:
      z.string().trim().min(1),
  });
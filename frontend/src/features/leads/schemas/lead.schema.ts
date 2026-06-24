import { z } from "zod";

export const leadSchema = z.object({
  name: z
    .string()
    .min(2, "Name is required"),

  email: z
    .string()
    .email("Invalid email"),

  phone: z
    .string()
    .min(10, "Phone is required"),

  source: z
    .string()
    .min(1, "Source is required"),

  notes: z
    .string()
    .optional(),
});

export type LeadFormData =
  z.infer<typeof leadSchema>;
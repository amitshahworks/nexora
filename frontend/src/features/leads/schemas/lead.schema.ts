import { z } from "zod";

export const leadSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z
    .string()
    .trim()
    .refine(
      (val) => val === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val),
      "Invalid email format"
    )
    .optional(),
  phone: z.string().trim().min(7, "Phone number is required"),
  source: z.string().trim().optional(),
  notes: z.string().trim().optional(),
});

export type LeadFormData = z.infer<typeof leadSchema>;

import { z } from "zod";

export const createOrganizationSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(3, "Organization name must be at least 3 characters"),
  adminName: z
    .string()
    .trim()
    .min(2, "Admin name must be at least 2 characters"),
  adminEmail: z.string().trim().email("Invalid email format"),
  adminPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[0-9]/, "Password must contain a number")
    .regex(/[^A-Za-z0-9]/, "Password must contain a special character"),
  plan: z.enum(["FREE", "PRO", "ENTERPRISE"]),
  isComplimentary: z.boolean().optional(),
  complimentaryExpiresAt: z.string().nullable().optional(),
  customMaxLeads: z.number().int().min(1).nullable().optional(),
  customMaxUsers: z.number().int().min(1).nullable().optional(),
});

export const updateOrganizationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters"),
  plan: z.enum(["FREE", "PRO", "ENTERPRISE"]),
});

export type CreateOrganizationFormData = z.infer<
  typeof createOrganizationSchema
>;
export type UpdateOrganizationFormData = z.infer<
  typeof updateOrganizationSchema
>;

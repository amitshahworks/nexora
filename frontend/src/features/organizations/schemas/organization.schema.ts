import { z } from "zod";

export const createOrganizationSchema =
  z.object({
    organizationName: z
      .string()
      .trim()
      .min(2),

    adminName: z
      .string()
      .trim()
      .min(2),

    adminEmail: z
      .email(),

    adminPassword: z
      .string()
      .min(8),

    plan: z.enum([
      "FREE",
      "PRO",
      "ENTERPRISE",
    ]),
  });

export const updateOrganizationSchema =
  z.object({
    name: z
      .string()
      .trim()
      .min(2),

    plan: z.enum([
      "FREE",
      "PRO",
      "ENTERPRISE",
    ]),
  });

export type CreateOrganizationFormData =
  z.infer<
    typeof createOrganizationSchema
  >;

export type UpdateOrganizationFormData =
  z.infer<
    typeof updateOrganizationSchema
  >;
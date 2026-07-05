/**
 * Validation schemas for Organization module requests.
 *
 * All organization-related input is validated before reaching the service
 * layer. This ensures consistent API behavior and protects business logic
 * from malformed or invalid input.
 */

import { Plan } from "@prisma/client";
import { z } from "zod";

/**
 * Validates requests for creating a new organization and its first
 * administrator.
 */
export const createOrganizationSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(2, "Organization name must be at least 2 characters.")
    .max(100, "Organization name cannot exceed 100 characters."),

  adminName: z
    .string()
    .trim()
    .min(2, "Admin name must be at least 2 characters.")
    .max(100, "Admin name cannot exceed 100 characters."),

  adminEmail: z
    .email("Please provide a valid email address.")
    .trim()
    .toLowerCase(),

  adminPassword: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(100)
    .regex(
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/,
      "Password must contain uppercase, lowercase, number and special character."
    ),

  plan: z.nativeEnum(Plan).optional(),
});

/**
 * Validates organization update requests.
 *
 * At least one field must be supplied.
 */
export const updateOrganizationSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2)
      .max(100)
      .optional(),

    plan: z.nativeEnum(Plan).optional(),
  })
  .refine(
    (data) => data.name !== undefined || data.plan !== undefined,
    {
      message: "At least one field is required.",
    }
  );

/**
 * Validates organization activation/suspension requests.
 */
export const updateOrganizationStatusSchema = z.object({
  isActive: z.boolean(),
});
/**
 * Validation schemas for Organization module requests.
 *
 * All organization-related input is validated before reaching the service
 * layer. This ensures consistent API behavior and protects business logic
 * from malformed or invalid input.
 */

import { Plan, SubscriptionStatus } from "@prisma/client";
import { z } from "zod";
import { SUBSCRIPTION_FEATURES } from "../subscription/subscription.constants";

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
  isComplimentary: z.boolean().optional(),
  complimentaryExpiresAt: z.string().datetime().nullable().optional(),
  customMaxLeads: z.number().int().min(1).max(10000000).nullable().optional(),
  customMaxUsers: z.number().int().min(1).max(100000).nullable().optional(),
  customFeatures: z.array(z.enum(SUBSCRIPTION_FEATURES)).nullable().optional(),
  reason: z.string().trim().max(300).optional(),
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
    subscriptionStatus: z.nativeEnum(SubscriptionStatus).optional(),
    isComplimentary: z.boolean().optional(),
    complimentaryExpiresAt: z.string().datetime().nullable().optional(),
    currentPeriodEnd: z.string().datetime().nullable().optional(),
    customMaxLeads: z.number().int().min(1).max(10000000).nullable().optional(),
    customMaxUsers: z.number().int().min(1).max(100000).nullable().optional(),
    customFeatures: z.array(z.enum(SUBSCRIPTION_FEATURES)).nullable().optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.plan !== undefined ||
      data.subscriptionStatus !== undefined ||
      data.isComplimentary !== undefined ||
      data.complimentaryExpiresAt !== undefined ||
      data.currentPeriodEnd !== undefined ||
      data.customMaxLeads !== undefined ||
      data.customMaxUsers !== undefined ||
      data.customFeatures !== undefined,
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
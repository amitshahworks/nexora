import { Plan, SubscriptionStatus } from "@prisma/client";
import { z } from "zod";
import { SUBSCRIPTION_FEATURES } from "./subscription.constants";

export const createCheckoutOrderSchema = z.object({
  plan: z.enum(["PRO", "ENTERPRISE"] as const),
});

export const verifyCheckoutPaymentSchema = z.object({
  orderId: z.string().trim().min(1, "Razorpay orderId is required"),
  paymentId: z.string().trim().min(1, "Razorpay paymentId is required"),
  signature: z.string().trim().min(1, "Razorpay signature is required"),
});

export const superAdminUpdateSubscriptionSchema = z.object({
  plan: z.nativeEnum(Plan).optional(),
  subscriptionStatus: z.nativeEnum(SubscriptionStatus).optional(),
  isComplimentary: z.boolean().optional(),
  complimentaryExpiresAt: z.string().datetime().nullable().optional(),
  currentPeriodEnd: z.string().datetime().nullable().optional(),
  customMaxLeads: z.number().int().min(1).max(10000000).nullable().optional(),
  customMaxUsers: z.number().int().min(1).max(100000).nullable().optional(),
  customFeatures: z.array(z.enum(SUBSCRIPTION_FEATURES)).nullable().optional(),
  reason: z.string().trim().max(300).optional(),
});

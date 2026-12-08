import { AdmissionPaymentStatus, PaymentMethod } from "@prisma/client";
import { z } from "zod";

export const createPaymentSchema = z.object({
  amount: z.coerce
    .number()
    .finite()
    .positive("Payment amount must be greater than zero")
    .max(100000000, "Amount is too large"),
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .min(3)
    .max(6)
    .default("INR")
    .optional(),
  status: z
    .nativeEnum(AdmissionPaymentStatus)
    .default(AdmissionPaymentStatus.PENDING)
    .optional(),
  method: z.nativeEnum(PaymentMethod).default(PaymentMethod.UPI).optional(),
  referenceNumber: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
  paidAt: z.string().datetime().optional(),
  markAdmissionDone: z.boolean().optional(),
});

export const updatePaymentSchema = z.object({
  status: z.nativeEnum(AdmissionPaymentStatus).optional(),
  method: z.nativeEnum(PaymentMethod).optional(),
  referenceNumber: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(500).optional(),
  paidAt: z.string().datetime().optional(),
  markAdmissionDone: z.boolean().optional(),
});

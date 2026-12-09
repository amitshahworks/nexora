import { z } from "zod";
import { normalizeAndValidateEmailSyntax } from "./email-validation.helper";

const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .regex(/[A-Z]/, "Password must contain at least one uppercase letter")
  .regex(/[a-z]/, "Password must contain at least one lowercase letter")
  .regex(/[0-9]/, "Password must contain at least one number")
  .regex(/[^A-Za-z0-9]/, "Password must contain at least one special character");

const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .refine((value) => normalizeAndValidateEmailSyntax(value).valid, {
    message: "Please enter a valid email address",
  })
  .transform((value) => normalizeAndValidateEmailSyntax(value).normalized);

const otpCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Verification code must be a 6-digit number");

export const registerSchema = z
  .object({
    organizationName: z
      .string()
      .trim()
      .min(3, "Organization name must be at least 3 characters")
      .max(100, "Organization name cannot exceed 100 characters"),
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name cannot exceed 100 characters"),
    email: normalizedEmailSchema,
    password: strongPasswordSchema,
    confirmPassword: z.string().optional(),
  })
  .refine(
    (data) =>
      data.confirmPassword === undefined ||
      data.password === data.confirmPassword,
    {
      path: ["confirmPassword"],
      message: "Passwords do not match",
    }
  );

export const verifyRegistrationOtpSchema = z.object({
  email: normalizedEmailSchema,
  otp: otpCodeSchema,
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});

export const googleAuthSchema = z.object({
  idToken: z.string().trim().min(1, "Google credential token is required"),
  organizationName: z
    .string()
    .trim()
    .min(3, "Organization name must be at least 3 characters")
    .max(100, "Organization name cannot exceed 100 characters")
    .optional(),
});

export const googleLinkSchema = z.object({
  idToken: z.string().trim().min(1, "Google credential token is required"),
  password: z.string().min(1, "Current password is required"),
});

export const forgotPasswordSchema = z.object({
  email: normalizedEmailSchema,
});

export const verifyResetOtpSchema = z.object({
  email: normalizedEmailSchema,
  otp: otpCodeSchema,
});

export const resetPasswordSchema = z
  .object({
    resetToken: z.string().trim().min(16, "Invalid password reset token"),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Password confirmation is required"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().optional(),
    googleIdToken: z.string().trim().optional(),
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, "Password confirmation is required"),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const refreshTokenSchema = z.object({
  refreshToken: z.string().trim().min(1, "Refresh token is required"),
});

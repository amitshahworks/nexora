/**
 * Type contracts for authentication requests and responses.
 */

import { Plan, Role } from "@prisma/client";

export interface RegisterInput {
  organizationName: string;
  name: string;
  email: string;
  password: string;
  confirmPassword?: string;
}

export interface RequestRegistrationOtpResponse {
  verificationRequired: true;
  email: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  message: string;
}

export interface VerifyRegistrationOtpInput {
  email: string;
  otp: string;
}

export interface AuthUserResponse {
  id: string;
  name: string;
  email: string;
  role: Role;
  organizationName?: string | null;
  organizationId?: string | null;
  organizationSlug?: string | null;
  organizationPlan?: Plan | null;
}

export interface RegisterResponse {
  accessToken: string;
  refreshToken: string;

  user: AuthUserResponse;

  organization: {
    id: string;
    name: string;
    slug: string;
    plan: Plan;
  };
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUserResponse;
}

export interface GoogleAuthInput {
  idToken: string;
  organizationName?: string;
}

export interface GoogleAuthResponse extends LoginResponse {
  organization?: {
    id: string;
    name: string;
    slug: string;
    plan: Plan;
  };
  isNewOrganization?: boolean;
}

export interface GoogleLinkInput {
  idToken: string;
  password: string;
}

export interface ForgotPasswordInput {
  email: string;
}

export interface VerifyResetOtpInput {
  email: string;
  otp: string;
}

export interface VerifyResetOtpResponse {
  resetToken: string;
  expiresInSeconds: number;
}

export interface ResetPasswordInput {
  resetToken: string;
  newPassword: string;
  confirmPassword: string;
}

export interface ChangePasswordInput {
  currentPassword?: string;
  googleIdToken?: string;
  newPassword: string;
  confirmPassword: string;
}

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}

export interface LogoutResponse {
  message: string;
}

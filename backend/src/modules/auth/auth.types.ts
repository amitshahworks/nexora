/**
 * Type contracts for authentication requests and responses.
 *
 * These interfaces define the data shape used between the auth controller,
 * service layer, and API responses.
 */

import { Plan, Role } from "@prisma/client";

export interface RegisterInput {
  organizationName: string;
  name: string;
  email: string;
  password: string;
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

export interface RefreshTokenResponse {
  accessToken: string;
  refreshToken: string;
}

export interface LogoutResponse {
  message: string;
}
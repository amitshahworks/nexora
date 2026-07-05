/**
 * Type contracts for authentication requests and responses.
 *
 * These interfaces define the data shape used between the auth controller,
 * service layer, and API responses.
 */

import { Role } from "@prisma/client";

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
}

export interface RegisterResponse {
  accessToken: string;

  user: AuthUserResponse;

  organization: {
    id: string;
    name: string;
    slug: string;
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
}

export interface LogoutResponse {
  message: string;
}
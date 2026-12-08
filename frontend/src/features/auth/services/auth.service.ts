/**
 * Authentication service.
 *
 * Centralizes all authentication API calls so components and hooks never
 * interact with Axios directly.
 */

import { api } from "@/services/api";

export interface RegisterRequest {
  organizationName: string;
  name: string;
  email: string;
  password: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  organizationName?: string;
  organizationId?: string;
  organizationSlug?: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
}

export interface RegisterResponse {
  accessToken: string;
  refreshToken: string;
  user: AuthUser;
  organization: {
    id: string;
    name: string;
    slug: string;
  };
}

export class AuthService {
  static async register(
    data: RegisterRequest
  ): Promise<RegisterResponse> {
    const response = await api.post(
      "/auth/register",
      data
    );

    return response.data.data;
  }

  /**
   * Login user.
   */
  static async login(
    data: LoginRequest
  ): Promise<LoginResponse> {
    const response = await api.post(
      "/auth/login",
      data
    );

    return response.data.data;
  }

  /**
   * Refresh access token.
   */
  static async refresh(
    refreshToken: string
  ): Promise<{
    accessToken: string;
  }> {
    const response = await api.post(
      "/auth/refresh",
      {
        refreshToken,
      }
    );

    return response.data.data;
  }

  /**
   * Logout current user.
   */
  static async logout() {
    await api.post("/auth/logout");
  }
}
/**
 * Authentication service.
 *
 * Centralizes all authentication API calls so components and hooks never
 * interact with Axios directly.
 */

import { api } from "@/services/api";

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

export class AuthService {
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
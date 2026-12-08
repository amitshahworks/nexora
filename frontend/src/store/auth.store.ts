/**
 * Authentication state store.
 *
 * Persists the authenticated user and token pair so the application can keep
 * users signed in across page refreshes. Access tokens are used for API
 * authorization, while refresh tokens allow the API client to renew sessions.
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
  organizationName?: string | null;
  organizationId?: string | null;
  organizationSlug?: string | null;
  organizationPlan?: string | null;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: AuthUser | null;

  login: (
    accessToken: string,
    refreshToken: string,
    user: AuthUser
  ) => void;

  setAccessToken: (accessToken: string) => void;

  setTokens: (
    accessToken: string,
    refreshToken?: string
  ) => void;

  logout: () => void;
}

export const useAuthStore =
  create<AuthState>()(
    persist(
      (set) => ({
        accessToken: null,
        refreshToken: null,
        user: null,

        login: (
          accessToken,
          refreshToken,
          user
        ) =>
          set({
            accessToken,
            refreshToken,
            user,
          }),

        setAccessToken: (accessToken) =>
          set({
            accessToken,
          }),

        setTokens: (
          accessToken,
          refreshToken
        ) =>
          set((state) => ({
            accessToken,
            refreshToken:
              refreshToken ??
              state.refreshToken,
          })),

        logout: () =>
          set({
            accessToken: null,
            refreshToken: null,
            user: null,
          }),
      }),
      {
        name: "nexora-auth",
      }
    )
  );
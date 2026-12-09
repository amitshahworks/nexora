/**
 * Shared Axios clients used across the application.
 *
 * The main API client attaches the access token to protected requests. A
 * separate refresh client and single-flight promise ensure concurrent 401
 * responses share one token refresh call without redirecting failed login
 * attempts.
 */

import axios, { AxiosError } from "axios";

import type {
  InternalAxiosRequestConfig,
} from "axios";

import { useAuthStore } from "@/store/auth.store";
import { queryClient } from "@/services/queryClient";

const API_BASE_URL =
  import.meta.env.VITE_API_URL ??
  "http://localhost:8000/api";

interface RetryRequestConfig
  extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

export const api = axios.create({
  baseURL: API_BASE_URL,
});

const refreshApi = axios.create({
  baseURL: API_BASE_URL,
});

let refreshPromise: Promise<string> | null = null;

function isAuthEndpoint(url?: string): boolean {
  if (!url) return false;
  if (url.includes("/auth/change-password")) {
    return false;
  }
  return (
    url.includes("/auth/login") ||
    url.includes("/auth/register") ||
    url.includes("/auth/google") ||
    url.includes("/auth/forgot-password") ||
    url.includes("/auth/reset-password") ||
    url.includes("/auth/refresh")
  );
}

async function performTokenRefresh(): Promise<string> {
  const { refreshToken, setTokens } =
    useAuthStore.getState();

  if (!refreshToken) {
    throw new Error("Missing refresh token");
  }

  const response = await refreshApi.post(
    "/auth/refresh",
    {
      refreshToken,
    }
  );

  const {
    accessToken,
    refreshToken: rotatedRefreshToken,
  } = response.data.data as {
    accessToken: string;
    refreshToken?: string;
  };

  setTokens(
    accessToken,
    rotatedRefreshToken
  );

  return accessToken;
}

api.interceptors.request.use((config) => {
  const accessToken =
    useAuthStore.getState().accessToken;

  if (accessToken) {
    config.headers.Authorization =
      `Bearer ${accessToken}`;
  }

  return config;
});

api.interceptors.response.use(
  (response) => response,

  async (error: AxiosError) => {
    const originalRequest =
      error.config as RetryRequestConfig | undefined;

    if (
      error.response?.status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthEndpoint(originalRequest.url)
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    const { refreshToken, logout } =
      useAuthStore.getState();

    if (!refreshToken) {
      logout();
      queryClient.clear();
      if (window.location.pathname !== "/auth/login") {
        window.location.href = "/auth/login";
      }
      return Promise.reject(error);
    }

    try {
      if (!refreshPromise) {
        refreshPromise = performTokenRefresh().finally(
          () => {
            refreshPromise = null;
          }
        );
      }

      const newAccessToken = await refreshPromise;

      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return api(originalRequest);
    } catch (refreshError) {
      logout();
      queryClient.clear();
      if (window.location.pathname !== "/auth/login") {
        window.location.href = "/auth/login";
      }

      return Promise.reject(refreshError);
    }
  }
);

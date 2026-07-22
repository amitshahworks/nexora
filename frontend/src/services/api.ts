/**
 * Shared Axios clients used across the application.
 *
 * The main API client attaches the access token to protected requests. A
 * separate refresh client is used for token renewal so refresh requests do not
 * pass through the same interceptors and create circular dependencies.
 */

import axios, { AxiosError } from "axios";

import type {
  InternalAxiosRequestConfig,
} from "axios";

import { useAuthStore } from "@/store/auth.store";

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
      originalRequest._retry
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    const {
      refreshToken,
      setAccessToken,
      logout,
    } = useAuthStore.getState();

    if (!refreshToken) {
      logout();
      window.location.href = "/auth/login";
      return Promise.reject(error);
    }

    try {
      const response = await refreshApi.post(
        "/auth/refresh",
        {
          refreshToken,
        }
      );

      const newAccessToken =
        response.data.data.accessToken;

      setAccessToken(newAccessToken);

      originalRequest.headers.Authorization =
        `Bearer ${newAccessToken}`;

      return api(originalRequest);
    } catch (refreshError) {
      logout();
      window.location.href = "/auth/login";

      return Promise.reject(refreshError);
    }
  }
);
import axios from "axios";
import { useAuthStore } from "@/store/auth.store";

export const api =
  axios.create({
    baseURL:
      "http://localhost:8000/api",
  });

api.interceptors.request.use(
  (config) => {
    const token =
      useAuthStore
        .getState()
        .token;

    if (token) {
      config.headers.Authorization =
        `Bearer ${token}`;
    }

    return config;
  }
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (
      error.response?.status ===
      401
    ) {
      useAuthStore
        .getState()
        .logout();

      window.location.href =
        "/auth/login";
    }

    return Promise.reject(
      error
    );
  }
);
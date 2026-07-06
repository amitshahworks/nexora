/**
 * Handles login form submission.
 *
 * The hook stores both access and refresh tokens after successful login so the
 * API client can refresh expired sessions automatically.
 */

import axios from "axios";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { AuthService } from "../services/auth.service";
import { useAuthStore } from "@/store/auth.store";

export function useLogin() {
  const navigate = useNavigate();

  const login = useAuthStore((state) => state.login);

  const handleLogin = async (data: {
    email: string;
    password: string;
  }) => {
    try {
      const response = await AuthService.login(data);

      login(
        response.accessToken,
        response.refreshToken,
        response.user
      );

      toast.success("Login successful");

      navigate("/");
    } catch (error: unknown) {
      if (axios.isAxiosError(error)) {
        toast.error(
          error.response?.data?.message ?? "Login failed"
        );
        return;
      }

      toast.error("Something went wrong");
    }
  };

  return {
    handleLogin,
  };
}
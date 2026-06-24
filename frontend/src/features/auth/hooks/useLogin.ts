
import axios from "axios";

import { useNavigate }
  from "react-router-dom";

import { toast }
  from "sonner";

import { loginApi }
  from "../api/login";

import { useAuthStore }
  from "@/store/auth.store";

export function useLogin() {
  const navigate =
    useNavigate();

  const login =
    useAuthStore(
      (s) => s.login
    );

  const handleLogin =
    async (
      data: {
        email: string;
        password: string;
      }
    ) => {
      console.log("LOGIN CLICKED");
      console.log(data);
      try {
        const response =
          await loginApi(data);

        const {
          accessToken,
          user,
        } = response.data.data;

        login(
          accessToken,
          user
        );

        toast.success(
          "Login successful"
        );

        navigate("/");
      } catch (error: unknown) {
            if (axios.isAxiosError(error)) {
                toast.error(
                error.response?.data?.message ??
                "Login failed"
                );
            } else {
                toast.error(
                "Something went wrong"
                );
            }
        }
    };

  return {
    handleLogin,
  };
}
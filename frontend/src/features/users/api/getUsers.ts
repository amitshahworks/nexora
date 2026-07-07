import { api } from "@/services/api";

import type {
  UserRole,
  UsersResponse,
} from "../types/user.types";

export interface GetUsersParams {
  page?: number;
  limit?: number;
  search?: string;
  role?: UserRole | "";
}

export const getUsers = async (
  params?: GetUsersParams
): Promise<UsersResponse> => {
  const response = await api.get(
    "/users",
    {
      params,
    }
  );

  return response.data.data;
};
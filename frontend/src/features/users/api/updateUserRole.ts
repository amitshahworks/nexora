import { api } from "@/services/api";

import type {
  UserRole,
} from "../types/user.types";

interface UpdateUserRoleInput {
  userId: string;
  role: UserRole;
}

export const updateUserRole = ({
  userId,
  role,
}: UpdateUserRoleInput) =>
  api.patch(
    `/users/${userId}/role`,
    {
      role,
    }
  );
import { api } from "@/services/api";

interface UpdateUserStatusInput {
  userId: string;
  isActive: boolean;
}

export const updateUserStatus = ({
  userId,
  isActive,
}: UpdateUserStatusInput) =>
  api.patch(
    `/users/${userId}/status`,
    {
      isActive,
    }
  );
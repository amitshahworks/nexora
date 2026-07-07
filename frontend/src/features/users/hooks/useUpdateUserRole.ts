import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  updateUserRole,
} from "../api/updateUserRole";

export function useUpdateUserRole() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: updateUserRole,

    onSuccess: () => {
      toast.success(
        "User role updated successfully"
      );

      queryClient.invalidateQueries({
        queryKey: ["users"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to update user role"
      );
    },
  });
}
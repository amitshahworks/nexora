import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  updateUserStatus,
} from "../api/updateUserStatus";

export function useUpdateUserStatus() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: updateUserStatus,

    onSuccess: () => {
      toast.success(
        "User status updated successfully"
      );

      queryClient.invalidateQueries({
        queryKey: ["users"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to update user status"
      );
    },
  });
}
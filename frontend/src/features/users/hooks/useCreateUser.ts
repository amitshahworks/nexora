import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  createUser,
} from "../api/createUser";

export function useCreateUser() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: createUser,

    onSuccess: () => {
      toast.success(
        "User created successfully"
      );

      queryClient.invalidateQueries({
        queryKey: [
          "users",
        ],
      });
    },

    onError: () => {
      toast.error(
        "Failed to create user"
      );
    },
  });
}
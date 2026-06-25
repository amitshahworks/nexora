import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { deleteFollowup } from "../api/getFollowups";

export function useDeleteFollowup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteFollowup,

    onSuccess: () => {
      toast.success("Followup deleted");

      queryClient.invalidateQueries({
        queryKey: ["followups"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to delete followup"
      );
    },
  });
}
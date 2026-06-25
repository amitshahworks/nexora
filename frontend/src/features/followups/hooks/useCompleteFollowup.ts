import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { completeFollowup } from "../api/getFollowups";

export function useCompleteFollowup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: completeFollowup,

    onSuccess: () => {
      toast.success("Followup completed");

      queryClient.invalidateQueries({
        queryKey: ["followups"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to complete followup"
      );
    },
  });
}
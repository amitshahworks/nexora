import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  deleteFollowup,
} from "../api/getFollowups";

interface DeleteFollowupInput {
  followupId: string;
  leadId?: string;
}

export function useDeleteFollowup() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: ({
      followupId,
    }: DeleteFollowupInput) =>
      deleteFollowup(
        followupId
      ),

    onSuccess: (
      _response,
      variables
    ) => {
      toast.success(
        "Follow-up deleted"
      );

      queryClient.invalidateQueries({
        queryKey: ["followups"],
      });

      if (variables.leadId) {
        queryClient.invalidateQueries({
          queryKey: [
            "lead",
            variables.leadId,
          ],
        });
      }
    },

    onError: () => {
      toast.error(
        "Failed to delete follow-up"
      );
    },
  });
}
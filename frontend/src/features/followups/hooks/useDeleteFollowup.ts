import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { deleteFollowup } from "../api/getFollowups";

interface DeleteFollowupInput {
  followupId: string;
  leadId?: string;
}

export function useDeleteFollowup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ followupId }: DeleteFollowupInput) =>
      deleteFollowup(followupId),
    onSuccess: (_response, variables) => {
      toast.success("Follow-up deleted");
      queryClient.invalidateQueries({ queryKey: ["followups"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({
        queryKey: ["dashboard-overdue-followups"],
      });
      if (variables.leadId) {
        queryClient.invalidateQueries({
          queryKey: ["lead", variables.leadId],
        });
      }
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to delete follow-up"));
    },
  });
}

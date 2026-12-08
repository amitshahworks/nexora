import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { updateFollowupStatus } from "../api/getFollowups";
import type { FollowUpStatus } from "../types/followup.types";

interface UpdateFollowupStatusInput {
  followupId: string;
  status: FollowUpStatus;
  leadId?: string;
}

export function useUpdateFollowupStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ followupId, status }: UpdateFollowupStatusInput) =>
      updateFollowupStatus(followupId, status),
    onSuccess: (_response, variables) => {
      toast.success("Follow-up status updated");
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
      toast.error(
        getApiErrorMessage(error, "Failed to update follow-up status")
      );
    },
  });
}

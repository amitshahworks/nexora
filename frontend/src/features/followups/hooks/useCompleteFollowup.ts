import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { completeFollowup } from "../api/getFollowups";

interface CompleteFollowupInput {
  followupId: string;
  leadId?: string;
}

export function useCompleteFollowup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ followupId }: CompleteFollowupInput) =>
      completeFollowup(followupId),
    onSuccess: (_response, variables) => {
      toast.success("Follow-up completed");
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
      toast.error(getApiErrorMessage(error, "Failed to complete follow-up"));
    },
  });
}

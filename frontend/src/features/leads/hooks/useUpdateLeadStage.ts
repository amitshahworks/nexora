import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { updateLeadStage } from "../api/updateLeadStage";

interface Payload {
  leadId: string;
  stage: string;
}

export function useUpdateLeadStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, stage }: Payload) =>
      updateLeadStage(leadId, stage),
    onSuccess: (_, variables) => {
      toast.success("Lead stage updated");
      queryClient.invalidateQueries({ queryKey: ["lead", variables.leadId] });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["lead-pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-counselors"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update stage"));
    },
  });
}

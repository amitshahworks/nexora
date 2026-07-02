import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  updateLeadStage,
} from "../api/updateLeadStage";

interface Payload {
  leadId: string;
  stage: string;
}

export function useUpdateLeadStage() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: ({
      leadId,
      stage,
    }: Payload) =>
      updateLeadStage(
        leadId,
        stage
      ),

    onSuccess: (
      _,
      variables
    ) => {
      toast.success(
        "Lead stage updated"
      );

      queryClient.invalidateQueries({
        queryKey: [
          "lead",
          variables.leadId,
        ],
      });

      queryClient.invalidateQueries({
        queryKey: ["leads"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to update stage"
      );
    },
  });
}
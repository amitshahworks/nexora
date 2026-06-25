import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast }
  from "sonner";

import {
  createFollowup,
} from "../api/getFollowups";

interface Payload {
  leadId: string;

  data: {
    title: string;
    notes?: string;
    dueDate: string;
  };
}

export function useCreateFollowup() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: ({
      leadId,
      data,
    }: Payload) =>
      createFollowup(
        leadId,
        data
      ),

    onSuccess: (_, variables) => {
      toast.success(
        "Followup created successfully"
      );

      queryClient.invalidateQueries({
        queryKey: [
          "followups",
        ],
      });

      queryClient.invalidateQueries({
        queryKey: [
          "lead",
          variables.leadId,
        ],
      });
    },

    onError: () => {
      toast.error(
        "Failed to create followup"
      );
    },
  });
}
import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  updateLeadStatus,
} from "../api/updateLeadStatus";

interface Payload {
  leadId: string;
  status: string;
}

export function useUpdateLeadStatus() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: ({
      leadId,
      status,
    }: Payload) =>
      updateLeadStatus(
        leadId,
        status
      ),

    onSuccess: (
      _,
      variables
    ) => {
      toast.success(
        "Status updated"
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
        "Failed to update status"
      );
    },
  });
}
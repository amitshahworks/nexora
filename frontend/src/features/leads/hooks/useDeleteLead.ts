import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  deleteLead,
} from "../api/getLeads";

export function useDeleteLead() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: (
      leadId: string
    ) =>
      deleteLead(leadId),

    onSuccess: () => {
      toast.success(
        "Lead deleted successfully"
      );

      queryClient.invalidateQueries({
        queryKey: ["leads"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to delete lead"
      );
    },
  });
}
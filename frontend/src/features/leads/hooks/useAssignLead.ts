import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  assignLead,
} from "../api/assignLead";

interface Payload {
  leadId: string;

  assignedToId: string;
}

export function useAssignLead() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: ({
      leadId,
      assignedToId,
    }: Payload) =>
      assignLead(
        leadId,
        assignedToId
      ),

    onSuccess: () => {
      toast.success(
        "Lead assigned successfully"
      );

      queryClient.invalidateQueries({
        queryKey: [
          "lead",
        ],
      });

      queryClient.invalidateQueries({
        queryKey: [
          "leads",
        ],
      });
    },

    onError: () => {
      toast.error(
        "Failed to assign lead"
      );
    },
  });
}
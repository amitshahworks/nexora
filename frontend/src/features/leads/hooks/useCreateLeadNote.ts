import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  createLeadNote,
} from "../api/createLeadNote";

interface Payload {
  leadId: string;
  note: string;
}

export function useCreateLeadNote() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: ({
      leadId,
      note,
    }: Payload) =>
      createLeadNote(
        leadId,
        note
      ),

    onSuccess: (
      _,
      variables
    ) => {
      toast.success(
        "Note added successfully"
      );

      queryClient.invalidateQueries({
        queryKey: [
          "lead",
          variables.leadId,
        ],
      });
    },

    onError: () => {
      toast.error(
        "Failed to add note"
      );
    },
  });
}
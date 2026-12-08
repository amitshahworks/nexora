import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { createLeadNote } from "../api/createLeadNote";

interface Payload {
  leadId: string;
  note: string;
}

export function useCreateLeadNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, note }: Payload) => createLeadNote(leadId, note),
    onSuccess: (_, variables) => {
      toast.success("Note added successfully");
      queryClient.invalidateQueries({ queryKey: ["lead", variables.leadId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to add note"));
    },
  });
}

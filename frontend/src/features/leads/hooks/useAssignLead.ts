import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { assignLead } from "../api/assignLead";

interface Payload {
  leadId: string;
  assignedToId: string;
}

export function useAssignLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, assignedToId }: Payload) =>
      assignLead(leadId, assignedToId),
    onSuccess: (_, variables) => {
      toast.success("Lead assigned successfully");
      queryClient.invalidateQueries({ queryKey: ["lead", variables.leadId] });
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-counselors"] });
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to assign lead"));
    },
  });
}

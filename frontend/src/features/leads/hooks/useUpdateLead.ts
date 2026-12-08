import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { updateLead } from "../api/getLeads";
import type { UpdateLeadInput } from "../types/lead.types";

interface UpdateLeadVariables {
  leadId: string;
  data: UpdateLeadInput;
}

export function useUpdateLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, data }: UpdateLeadVariables) =>
      updateLead(leadId, data),
    onSuccess: (_response, variables) => {
      toast.success("Lead updated successfully");
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["lead", variables.leadId] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-sources"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update lead"));
    },
  });
}

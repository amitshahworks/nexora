import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { deleteLead } from "../api/getLeads";

export function useDeleteLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (leadId: string) => deleteLead(leadId),
    onSuccess: () => {
      toast.success("Lead deleted successfully");
      queryClient.invalidateQueries({ queryKey: ["leads"] });
      queryClient.invalidateQueries({ queryKey: ["lead-pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-pipeline"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-sources"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-counselors"] });
      queryClient.invalidateQueries({ queryKey: ["documents"] });
      queryClient.invalidateQueries({ queryKey: ["followups"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to delete lead"));
    },
  });
}

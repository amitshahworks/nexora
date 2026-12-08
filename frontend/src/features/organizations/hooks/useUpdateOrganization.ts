import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { updateOrganization } from "../api/updateOrganization";

export function useUpdateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateOrganization,
    onSuccess: (_res, variables) => {
      toast.success("Organization updated successfully");
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({
        queryKey: ["organization", variables.organizationId],
      });
      queryClient.invalidateQueries({ queryKey: ["platform-summary"] });
      queryClient.invalidateQueries({ queryKey: ["recent-organizations"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to update organization"));
    },
  });
}

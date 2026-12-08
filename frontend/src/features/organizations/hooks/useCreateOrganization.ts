import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/utils/apiError";
import { createOrganization } from "../api/createOrganization";

export function useCreateOrganization() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createOrganization,
    onSuccess: () => {
      toast.success("Organization created successfully");
      queryClient.invalidateQueries({ queryKey: ["organizations"] });
      queryClient.invalidateQueries({ queryKey: ["platform-summary"] });
      queryClient.invalidateQueries({ queryKey: ["recent-organizations"] });
      queryClient.invalidateQueries({ queryKey: ["platform-activity"] });
      queryClient.invalidateQueries({ queryKey: ["organization-growth"] });
    },
    onError: (error) => {
      toast.error(getApiErrorMessage(error, "Failed to create organization"));
    },
  });
}

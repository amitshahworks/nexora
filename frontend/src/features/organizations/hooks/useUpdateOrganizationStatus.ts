import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  updateOrganizationStatus,
} from "../api/updateOrganizationStatus";

export function useUpdateOrganizationStatus() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn:
      updateOrganizationStatus,

    onSuccess: () => {
      toast.success(
        "Organization status updated successfully"
      );

      queryClient.invalidateQueries({
        queryKey: ["organizations"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to update organization status"
      );
    },
  });
}
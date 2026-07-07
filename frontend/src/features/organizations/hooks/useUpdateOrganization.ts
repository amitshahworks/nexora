import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  updateOrganization,
} from "../api/updateOrganization";

export function useUpdateOrganization() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: updateOrganization,

    onSuccess: () => {
      toast.success(
        "Organization updated successfully"
      );

      queryClient.invalidateQueries({
        queryKey: ["organizations"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to update organization"
      );
    },
  });
}
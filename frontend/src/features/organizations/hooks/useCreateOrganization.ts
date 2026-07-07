import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  createOrganization,
} from "../api/createOrganization";

export function useCreateOrganization() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: createOrganization,

    onSuccess: () => {
      toast.success(
        "Organization created successfully"
      );

      queryClient.invalidateQueries({
        queryKey: ["organizations"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to create organization"
      );
    },
  });
}
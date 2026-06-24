import { useMutation } from "@tanstack/react-query";
import { useQueryClient } from "@tanstack/react-query";

import { toast } from "sonner";

import { createLead }
  from "../api/createLead";

export function useCreateLead() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: createLead,

    onSuccess: () => {
      toast.success(
        "Lead created successfully"
      );

      queryClient.invalidateQueries({
        queryKey: ["leads"],
      });
    },

    onError: () => {
      toast.error(
        "Failed to create lead"
      );
    },
  });
}
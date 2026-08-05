import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import {
  initiateVoiceCall,
} from "../api/initiateVoiceCall";

export function useInitiateVoiceCall(
  leadId: string
) {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn:
      initiateVoiceCall,

    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [
          "communications",
          "lead",
          leadId,
        ],
      });
    },
  });
}
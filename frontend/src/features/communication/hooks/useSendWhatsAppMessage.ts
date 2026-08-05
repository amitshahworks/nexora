import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import {
  sendWhatsAppMessage,
} from "../api/sendWhatsAppMessage";

export function useSendWhatsAppMessage(
  leadId: string
) {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn:
      sendWhatsAppMessage,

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
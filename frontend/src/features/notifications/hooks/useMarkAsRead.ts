import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  markNotificationRead,
} from "../api/getNotifications";

export function useMarkAsRead() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: (
      id: string
    ) =>
      markNotificationRead(
        id
      ),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [
          "notifications",
        ],
      });

      toast.success(
        "Notification marked as read"
      );
    },

    onError: () => {
      toast.error(
        "Failed to update notification"
      );
    },
  });
}
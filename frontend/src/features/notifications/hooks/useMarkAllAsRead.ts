import {
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { toast } from "sonner";

import {
  markAllNotificationsRead,
} from "../api/getNotifications";

export function useMarkAllAsRead() {
  const queryClient =
    useQueryClient();

  return useMutation({
    mutationFn: () =>
      markAllNotificationsRead(),

    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: [
          "notifications",
        ],
      });

      toast.success(
        "All notifications marked as read"
      );
    },

    onError: () => {
      toast.error(
        "Failed to update notifications"
      );
    },
  });
}
import {
  useQuery,
} from "@tanstack/react-query";

import {
  getNotifications,
} from "../api/getNotifications";

import type {
  NotificationsResponse,
} from "../types/notification.types";

export function useNotifications() {
  return useQuery<NotificationsResponse>({
    queryKey: [
      "notifications",
    ],

    queryFn: async () => {
      const res =
        await getNotifications();

      return res.data.data;
    },

    staleTime: 10000,

    refetchInterval:
    () =>
        document.visibilityState ===
        "visible"
        ? 15000
        : false,

    refetchOnWindowFocus:
    true,
  });
}
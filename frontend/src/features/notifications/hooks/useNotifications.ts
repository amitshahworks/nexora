import { useQuery } from "@tanstack/react-query";
import { useAuthStore } from "@/store/auth.store";
import { getNotifications } from "../api/getNotifications";
import type { NotificationsResponse } from "../types/notification.types";

export function useNotifications(page = 1, limit = 20) {
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const canUseTenantNotifications = Boolean(
    accessToken && user && user.role !== "SUPER_ADMIN"
  );

  return useQuery<NotificationsResponse>({
    queryKey: ["notifications", page, limit],
    enabled: canUseTenantNotifications,
    queryFn: async () => {
      const res = await getNotifications({ page, limit });
      return res.data.data;
    },
    staleTime: 10000,
    refetchInterval: () =>
      canUseTenantNotifications && document.visibilityState === "visible"
        ? 15000
        : false,
    refetchOnWindowFocus: true,
  });
}

import { api } from "@/services/api";

export const getNotifications = (params?: {
  page?: number;
  limit?: number;
}) =>
  api.get("/notifications", {
    params,
  });

export const markNotificationRead = (id: string) =>
  api.patch(`/notifications/${id}/read`);

export const markAllNotificationsRead = () =>
  api.patch("/notifications/read-all");

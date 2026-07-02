import { api } from "@/services/api";

export const getNotifications = () =>
  api.get("/notifications");

export const markNotificationRead = (
  id: string
) =>
  api.patch(
    `/notifications/${id}/read`
  );

export const markAllNotificationsRead =
  () =>
    api.patch(
      "/notifications/read-all"
    );
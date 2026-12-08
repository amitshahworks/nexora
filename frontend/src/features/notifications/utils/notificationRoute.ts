import type { Notification } from "../types/notification.types";

export function getNotificationTargetPath(notification: Notification): string {
  switch (notification.entityType) {
    case "LEAD":
      return notification.entityId
        ? `/leads/${notification.entityId}`
        : "/leads";
    case "FOLLOWUP":
      return "/followups";
    case "DOCUMENT":
      return "/documents";
    case "USER":
      return "/users";
    case "DASHBOARD":
      return "/";
    default:
      return "/notifications";
  }
}

export type NotificationEntityType =
  | "LEAD"
  | "FOLLOWUP"
  | "DOCUMENT"
  | "USER"
  | "DASHBOARD";

export interface Notification {
  id: string;
  title: string;
  message: string;
  type?: string;
  entityType?: NotificationEntityType | null;
  entityId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: Notification[];

  unreadCount: number;

  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
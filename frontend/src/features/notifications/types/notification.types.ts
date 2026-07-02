export interface Notification {
  id: string;

  title: string;

  message: string;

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
import {
  Button,
} from "@/components/ui/button";

import NotificationItem
  from "../components/NotificationItem";

import {
  useMarkAllAsRead,
} from "../hooks/useMarkAllAsRead";

import {
  useMarkAsRead,
} from "../hooks/useMarkAsRead";

import {
  useNotifications,
} from "../hooks/useNotifications";

export default function NotificationsPage() {
  const {
    data,
    isLoading,
    isError,
  } = useNotifications();

  const markRead =
    useMarkAsRead();

  const markAll =
    useMarkAllAsRead();

  if (isLoading) {
    return (
      <div className="p-6">
        Loading notifications...
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6 text-destructive">
        Failed to load notifications.
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Notifications
          </h1>

          <p className="text-muted-foreground">
            {data?.unreadCount ?? 0} unread
            notifications
          </p>
        </div>

        <Button
          disabled={
            markAll.isPending ||
            (data?.unreadCount ?? 0) ===
              0
          }
          onClick={() =>
            markAll.mutate()
          }
        >
          {markAll.isPending
            ? "Updating..."
            : "Mark All Read"}
        </Button>
      </div>

      <div className="space-y-4">
        {data?.notifications
          .length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
            No notifications.
          </div>
        ) : (
          data?.notifications.map(
            (
              notification
            ) => (
              <NotificationItem
                key={
                  notification.id
                }
                notification={
                  notification
                }
                onRead={(id) =>
                  markRead.mutate(id)
                }
              />
            )
          )
        )}
      </div>
    </div>
  );
}
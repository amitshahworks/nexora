import {
  Button,
} from "@/components/ui/button";
import { useMarkAsRead,} from "../hooks/useMarkAsRead";

import { useMarkAllAsRead } from "../hooks/useMarkAllAsRead";

import NotificationItem from "../components/NotificationItem";

import {
  useNotifications,
} from "../hooks/useNotifications";

export default function NotificationsPage() {
  const {
    data,
    isLoading,
  } =
    useNotifications();

    console.log("Notifications:", data);

    const markRead =
      useMarkAsRead();

    const markAll =
      useMarkAllAsRead();
    

  if (isLoading) {
    return (
      <div className="p-6">
        Loading...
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
            {
              data?.unreadCount
            }{" "}
            unread notifications
          </p>
        </div>

        <Button
          onClick={() =>
            markAll.mutate()
          }
        >
          Mark All Read
        </Button>
      </div>

      <div className="space-y-4">
        {data
          ?.notifications
          .length ===
        0 ? (
          <p>
            No notifications.
          </p>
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
                onRead={(id) => markRead.mutate(id) }
              />
            )
          )
        )}
      </div>
    </div>
  );
}
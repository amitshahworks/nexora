import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import NotificationItem from "../components/NotificationItem";
import { getNotificationTargetPath } from "../utils/notificationRoute";
import { useMarkAllAsRead } from "../hooks/useMarkAllAsRead";
import { useMarkAsRead } from "../hooks/useMarkAsRead";
import { useNotifications } from "../hooks/useNotifications";

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const { data, isLoading, isError } = useNotifications(page, 20);
  const markRead = useMarkAsRead();
  const markAll = useMarkAllAsRead();

  if (isLoading) {
    return <div className="p-6">Loading notifications...</div>;
  }

  if (isError) {
    return (
      <div className="p-6 text-destructive">
        Failed to load notifications.
      </div>
    );
  }

  const totalPages = Math.max(data?.pagination.totalPages ?? 1, 1);

  return (
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Notifications</h1>
          <p className="text-muted-foreground">
            {data?.unreadCount ?? 0} unread notifications
          </p>
        </div>

        <Button
          disabled={markAll.isPending || (data?.unreadCount ?? 0) === 0}
          onClick={() => markAll.mutate()}
        >
          {markAll.isPending ? "Updating..." : "Mark All Read"}
        </Button>
      </div>

      <div className="space-y-4">
        {data?.notifications.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
            No notifications.
          </div>
        ) : (
          data?.notifications.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onRead={(id) => markRead.mutate(id)}
              onClick={() => {
                if (!notification.isRead) {
                  markRead.mutate(notification.id);
                }
                navigate(getNotificationTargetPath(notification));
              }}
            />
          ))
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <p className="text-sm text-muted-foreground">
            Page {data?.pagination.page ?? page} of {totalPages}
          </p>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

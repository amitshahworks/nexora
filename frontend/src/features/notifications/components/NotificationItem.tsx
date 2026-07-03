import type {
  Notification,
} from "../types/notification.types";

interface Props {
  notification: Notification;

  onRead: (id: string) => void;
  onClick?: (notification: Notification) => void;

  compact?: boolean;
}

export default function NotificationItem({
  notification,
  onRead,
  onClick,
  compact = false,
}: Props) {
  return (
  <div
    onClick={() => {
      if (!notification.isRead) {
        onRead?.(notification.id);
      }

      onClick?.(notification);
    }}
    className={`
      cursor-pointer
      rounded-lg
      transition
      ${
        notification.isRead
          ? "bg-muted"
          : "border border-primary"
      }
      ${
        compact
          ? "p-3"
          : "p-4"
      }
    `}
  >
    <div className="flex justify-between gap-3">

      <div className="flex-1">

        <div className="flex items-center gap-2">

          {!notification.isRead && (
            <div className="h-2 w-2 rounded-full bg-blue-500" />
          )}

          <h3 className="font-semibold">
            {notification.title}
          </h3>

        </div>

        <p className="text-sm text-muted-foreground mt-1">
          {notification.message}
        </p>

        <p className="text-xs text-muted-foreground mt-2">
          {new Date(notification.createdAt).toLocaleString()}
        </p>

      </div>

      {!compact &&
        !notification.isRead && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRead?.(
                notification.id
              );
            }}
            className="text-primary text-sm font-medium"
          >
            Mark Read
          </button>
        )}

    </div>
  </div>
);
}
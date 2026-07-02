import type {
  Notification,
} from "../types/notification.types";

interface Props {
  notification: Notification;

  onRead: (
    id: string
  ) => void;
}

export default function NotificationItem({
  notification,
  onRead,
}: Props) {
  return (
    <div
      className={`border rounded-lg p-4 transition ${
        notification.isRead
          ? "bg-muted"
          : "bg-background border-primary"
      }`}
    >
      <div className="flex justify-between items-start">
        <div>
          <h3 className="font-semibold">
            {notification.title}
          </h3>

          <p className="text-sm text-muted-foreground mt-1">
            {notification.message}
          </p>

          <p className="text-xs text-muted-foreground mt-3">
            {new Date(
              notification.createdAt
            ).toLocaleString()}
          </p>
        </div>

        {!notification.isRead && (
          <button
            onClick={() =>
              onRead(
                notification.id
              )
            }
            className="text-primary text-sm font-medium"
          >
            Mark Read
          </button>
        )}
      </div>
    </div>
  );
}
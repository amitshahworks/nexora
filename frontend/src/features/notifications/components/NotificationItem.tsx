import {
  Button,
} from "@/components/ui/button";

import type {
  Notification,
} from "../types/notification.types";

import {
  formatRelativeTime,
} from "../utils/formatRelativeTime";

interface Props {
  notification: Notification;

  onRead: (
    id: string
  ) => void;

  onClick?: (
    notification: Notification
  ) => void;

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
        if (
          !notification.isRead
        ) {
          onRead(
            notification.id
          );
        }

        onClick?.(
          notification
        );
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
              {
                notification.title
              }
            </h3>
          </div>

          <p className="mt-1 text-sm text-muted-foreground">
            {
              notification.message
            }
          </p>

          <p className="mt-2 text-xs text-muted-foreground">
            {formatRelativeTime(
              notification.createdAt
            )}
          </p>
        </div>

        {!compact &&
          !notification.isRead && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={(
                event
              ) => {
                event.stopPropagation();

                if (
                  !notification.isRead
                ) {
                  onRead(
                    notification.id
                  );
                }
              }}
            >
              Mark Read
            </Button>
          )}
      </div>
    </div>
  );
}
import { Link } from "react-router-dom";

import {
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

import { Button } from "@/components/ui/button";

import { ScrollArea } from "@/components/ui/scroll-area";

import { useNotifications } from "../hooks/useNotifications";

import NotificationItem from "./NotificationItem";
import { useMarkAsRead } from "../hooks/useMarkAsRead";
import { useNavigate } from "react-router-dom";

export default function NotificationDropdown() {
  const { data, isLoading } = useNotifications();
    const markRead = useMarkAsRead();
    const navigate = useNavigate();
  return (
    <DropdownMenuContent
      align="end"
      className="w-96 p-0"
    >
      <DropdownMenuLabel className="flex items-center justify-between px-4 py-3">
        <span>Notifications</span>

        <span className="text-xs text-muted-foreground">
          {data?.unreadCount ?? 0} unread
        </span>
      </DropdownMenuLabel>

      <DropdownMenuSeparator />

      <ScrollArea className="max-h-96">
        {isLoading ? (
          <div className="p-4 text-sm">
            Loading...
          </div>
        ) : data?.notifications.length ? (
          data.notifications
            .slice(0, 5)
            .map((notification) => (
                <NotificationItem
                    compact
                    notification={notification}
                    onRead={(id) =>
                        markRead.mutate(id)
                    }
                    onClick={(notification) => {
                        /**
                         * We'll improve this later.
                         * For now, every notification
                         * opens the Notifications page.
                         */

                        navigate("/notifications");
                    }}
                />
            ))
            
        ) : (
          <div className="p-4 text-sm text-muted-foreground">
            No notifications
          </div>
        )}
      </ScrollArea>

      <DropdownMenuSeparator />

      <div className="p-3">
        <Button
          asChild
          variant="outline"
          className="w-full"
        >
          <Link to="/notifications">
            View All Notifications
          </Link>
        </Button>
      </div>
    </DropdownMenuContent>
  );
}
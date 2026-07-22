import {
  Bell,
  Menu,
  Search,
} from "lucide-react";

import {
  Avatar,
} from "@/components/ui/avatar";

import {
  Button,
} from "@/components/ui/button";

import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  Input,
} from "@/components/ui/input";

import NotificationDropdown
  from "@/features/notifications/components/NotificationDropdown";

import {
  useNotifications,
} from "@/features/notifications/hooks/useNotifications";

import {
  useAuthStore,
} from "@/store/auth.store";

interface Props {
  onOpenSidebar: () => void;
}

export default function AppNavbar({
  onOpenSidebar,
}: Props) {
  const user =
    useAuthStore(
      (state) => state.user
    );

  const {
    data,
  } = useNotifications();

  const unreadCount =
    data?.unreadCount ?? 0;

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b bg-background/95 px-4 backdrop-blur sm:px-5 lg:px-6">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 lg:hidden"
          aria-label="Open navigation menu"
          onClick={
            onOpenSidebar
          }
        >
          <Menu size={22} />
        </Button>

        <div className="relative hidden w-64 md:block lg:w-80">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <Input
            className="pl-10"
            placeholder="Search leads, users..."
          />
        </div>

        <p className="truncate text-sm font-medium md:hidden">
          {user?.organizationName ??
            "NEXORA"}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2 sm:gap-4">
        <DropdownMenu>
          <DropdownMenuTrigger
            asChild
          >
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="relative"
              aria-label="Open notifications"
            >
              <Bell size={21} />

              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold text-destructive-foreground">
                  {unreadCount > 99
                    ? "99+"
                    : unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>

          <NotificationDropdown />
        </DropdownMenu>

        <div className="flex items-center gap-3">
          <Avatar className="h-9 w-9">
            <div className="flex h-full w-full items-center justify-center bg-primary text-sm font-semibold text-primary-foreground">
              {user?.name
                ?.charAt(0)
                .toUpperCase() ??
                "U"}
            </div>
          </Avatar>

          <div className="hidden max-w-40 md:block">
            <p className="truncate text-sm font-medium">
              {user?.name ||
                "User"}
            </p>

            <p className="truncate text-xs text-muted-foreground">
              {user?.role ||
                "User"}
            </p>
          </div>
        </div>
      </div>
    </header>
  );
}
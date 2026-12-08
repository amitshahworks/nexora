import { useState } from "react";
import { Bell, Menu, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import NotificationDropdown from "@/features/notifications/components/NotificationDropdown";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";
import { useAuthStore } from "@/store/auth.store";
import UserDropdown from "@/layouts/components/UserDropdown";

interface Props {
  onOpenSidebar: () => void;
}

export default function AppNavbar({ onOpenSidebar }: Props) {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState("");
  const user = useAuthStore((state) => state.user);

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isAdmin = user?.role === "ADMIN";
  const isCounselor = user?.role === "COUNSELOR";

  const { data } = useNotifications();
  const unreadCount = isSuperAdmin ? 0 : (data?.unreadCount ?? 0);

  const workspaceLabel = isSuperAdmin
    ? "Platform Console"
    : isAdmin
      ? "Admission CRM"
      : isCounselor
        ? "My Workspace"
        : "Viewer Mode";

  const mobileTitle = isSuperAdmin
    ? "NEXORA"
    : (user?.organizationName ?? "NEXORA");

  const searchPlaceholder = isSuperAdmin
    ? "Search organizations..."
    : isCounselor
      ? "Search assigned leads..."
      : "Search leads...";

  function handleSearchSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    const targetBase = isSuperAdmin ? "/organizations" : "/leads";
    navigate(
      trimmed ? `${targetBase}?search=${encodeURIComponent(trimmed)}` : targetBase
    );
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border/70 bg-background/80 backdrop-blur-xl">
      <div className="flex h-[72px] items-center justify-between gap-4 px-4 sm:px-5 lg:px-7 xl:px-8">
        <div className="flex min-w-0 items-center gap-3 sm:gap-4">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="shrink-0 border border-border/70 bg-background/70 shadow-sm lg:hidden"
            aria-label="Open navigation menu"
            onClick={onOpenSidebar}
          >
            <Menu size={20} />
          </Button>

          <div className="min-w-0">
            <p className="truncate text-sm font-semibold md:hidden">
              {mobileTitle}
            </p>
            <p className="hidden text-xs text-muted-foreground md:block">
              {workspaceLabel}
            </p>
            <p className="hidden truncate text-sm font-semibold md:block">
              Welcome back, {user?.name ?? "User"}
            </p>
          </div>

          <form
            onSubmit={handleSearchSubmit}
            className="relative hidden w-64 lg:block xl:w-80"
          >
            <Search
              size={17}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              className="h-10 border-border/80 bg-background/70 pl-10 shadow-sm"
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
            />
          </form>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {!isSuperAdmin && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="relative border border-border/70 bg-background/70 shadow-sm"
                  aria-label="Open notifications"
                >
                  <Bell size={19} />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-background bg-destructive px-1 text-[10px] font-semibold text-white shadow-sm">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </Button>
              </DropdownMenuTrigger>

              <NotificationDropdown />
            </DropdownMenu>
          )}

          <div className="hidden max-w-[210px] sm:block">
            <UserDropdown />
          </div>

          <div className="sm:hidden">
            <UserDropdown compact />
          </div>
        </div>
      </div>
    </header>
  );
}

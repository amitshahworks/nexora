import {
Bell,
Search,
Menu,
} from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/auth.store";
import { DropdownMenu, DropdownMenuTrigger, } from "@/components/ui/dropdown-menu";
import NotificationDropdown from "@/features/notifications/components/NotificationDropdown";
import { useNotifications } from "@/features/notifications/hooks/useNotifications";

export default function AppNavbar() {
  const user = useAuthStore(
    (state) => state.user
  );

  const {
      data,
    } = useNotifications();

    const unreadCount =
      data?.unreadCount ?? 0;
   
return ( <header className="h-16 border-b bg-background flex items-center justify-between px-6"> 
<div className="flex items-center gap-4"> 
  <button className="lg:hidden"> 
    <Menu size={22} />
     </button>

    <div className="relative w-80 hidden md:block">
      <Search
        size={18}
        className="absolute left-3 top-3 text-muted-foreground"
      />

      <Input
        className="pl-10"
        placeholder="Search leads, users..."
      />
    </div>
  </div>

  <div className="flex items-center gap-5">
        <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="relative">
          <Bell size={22} />

          {unreadCount > 0 && (
            <span
              className="
              absolute
              -top-2
              -right-2
              min-w-5
              h-5
              rounded-full
              bg-red-500
              text-white
              text-[10px]
              flex
              items-center
              justify-center
              px-1
              font-semibold
            "
            >
              {unreadCount > 99
                ? "99+"
                : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>

  <NotificationDropdown />
</DropdownMenu>

    <div className="flex items-center gap-3">
      <Avatar>
        <div className="h-full w-full flex items-center justify-center bg-primary text-primary-foreground">
         {user?.name?.charAt(0)}
        </div>
      </Avatar>

      <div className="hidden md:block">
        <p className="text-sm font-medium">
         {user?.name || "User"}
        </p>

        <p className="text-xs text-muted-foreground">
          {user?.role || "User"}
        </p>
      </div>
    </div>
  </div>
</header>

);
}

import {
  LogOut,
  User,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  Avatar,
} from "@/components/ui/avatar";

import {
  Button,
} from "@/components/ui/button";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import {
  useAuthStore,
} from "@/store/auth.store";

export default function UserDropdown() {
  const navigate =
    useNavigate();

  const user =
    useAuthStore(
      (state) => state.user
    );

  const logout =
    useAuthStore(
      (state) => state.logout
    );

  const handleLogout = () => {
    logout();

    navigate(
      "/auth/login",
      {
        replace: true,
      }
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        asChild
      >
        <Button
          type="button"
          variant="ghost"
          className="h-auto w-full justify-start gap-3 px-2 py-2"
          aria-label="Open user menu"
        >
          <Avatar className="h-9 w-9 shrink-0">
            <div className="flex h-full w-full items-center justify-center bg-primary text-sm font-semibold text-primary-foreground">
              {user?.name
                ?.charAt(0)
                .toUpperCase() ??
                "U"}
            </div>
          </Avatar>

          <div className="min-w-0 text-left">
            <p className="truncate text-sm font-medium">
              {user?.name ??
                "User"}
            </p>

            <p className="truncate text-xs text-muted-foreground">
              {user?.role ??
                "User"}
            </p>
          </div>
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        className="w-64"
      >
        <DropdownMenuLabel>
          <div className="space-y-1">
            <p className="truncate text-sm font-medium">
              {user?.name ??
                "User"}
            </p>

            <p className="truncate text-xs font-normal text-muted-foreground">
              {user?.email ??
                ""}
            </p>
          </div>
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          disabled
        >
          <User
            size={16}
          />

          <span>
            {user?.role ??
              "User"}
          </span>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem
          variant="destructive"
          onClick={
            handleLogout
          }
        >
          <LogOut
            size={16}
          />

          Logout
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
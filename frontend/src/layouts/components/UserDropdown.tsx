import {
  LogOut,
  Settings,
  Shield,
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
import { AuthService } from "@/features/auth/services/auth.service";
import { queryClient } from "@/services/queryClient";

interface Props {
  compact?: boolean;
}

export default function UserDropdown({
  compact = false,
}: Props) {
  const navigate =
    useNavigate();

  const user =
    useAuthStore(
      (state) => state.user
    );

  const refreshToken =
    useAuthStore(
      (state) => state.refreshToken
    );

  const logout =
    useAuthStore(
      (state) => state.logout
    );

  const initials =
    user?.name
      ?.split(" ")
      .map((part) =>
        part.charAt(0)
      )
      .join("")
      .slice(0, 2)
      .toUpperCase() ??
    "U";

  const canOpenSettings =
    user?.role ===
      "ADMIN" ||
    user?.role ===
      "SUPER_ADMIN";

  const handleLogout = async () => {
    try {
      await AuthService.logout(refreshToken);
    } catch {
      // Clear local session even if the server token already expired.
    } finally {
      logout();
      queryClient.clear();
      navigate(
        "/auth/login",
        {
          replace: true,
        }
      );
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        asChild
      >
        <Button
        type="button"
        variant="ghost"
        className={
          compact
            ? "h-10 w-10 rounded-xl p-0"
            : "h-auto w-full justify-start gap-3 px-2 py-2"
        }
        aria-label="Open user menu"
      >
        <Avatar className="h-9 w-9 shrink-0">
          <div className="flex h-full w-full items-center justify-center bg-primary text-xs font-semibold text-primary-foreground">
            {initials}
          </div>
        </Avatar>

        {!compact && (
          <div className="min-w-0 flex-1 text-left">
            <p className="truncate text-sm font-medium">
              {user?.name ?? "User"}
            </p>

            <p className="truncate text-xs text-muted-foreground">
              {user?.role ?? "User"}
            </p>
          </div>
        )}
      </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={8}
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
          <Shield
            size={16}
          />

          <span>
            {user?.role ??
              "User"}
          </span>
        </DropdownMenuItem>

        {canOpenSettings && (
          <DropdownMenuItem
            onClick={() =>
              navigate(
                "/settings"
              )
            }
          >
            <Settings
              size={16}
            />

            Settings
          </DropdownMenuItem>
        )}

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
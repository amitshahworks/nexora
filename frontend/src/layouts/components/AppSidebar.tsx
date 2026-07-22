import {
  Bell,
  Building2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  PhoneCall,
  Settings,
  UserCog,
  Users,
} from "lucide-react";

import {
  Avatar,
} from "@/components/ui/avatar";

import {
  useAuthStore,
} from "@/store/auth.store";

import SidebarItem
  from "./SidebarItem";

interface Props {
  mobile?: boolean;
  onNavigate?: () => void;
}

export default function AppSidebar({
  mobile = false,
  onNavigate,
}: Props) {
  const user =
    useAuthStore(
      (state) => state.user
    );

  return (
    <aside
      className={
        mobile
          ? "flex h-full w-full flex-col bg-card"
          : "hidden h-screen w-72 shrink-0 flex-col border-r bg-card lg:flex"
      }
    >
      <div className="flex h-16 items-center gap-3 border-b px-5 sm:px-6">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
          <GraduationCap
            size={20}
          />
        </div>

        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold">
            {user?.organizationName ||
              "NEXORA"}
          </h1>

          <p className="text-xs text-muted-foreground">
            Admission CRM
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-2 overflow-y-auto p-4">
        <SidebarItem
          to="/"
          icon={LayoutDashboard}
          label="Dashboard"
          onClick={onNavigate}
        />

        <SidebarItem
          to="/leads"
          icon={Users}
          label="Leads"
          onClick={onNavigate}
        />

        <SidebarItem
          to="/followups"
          icon={PhoneCall}
          label="Followups"
          onClick={onNavigate}
        />

        <SidebarItem
          to="/notifications"
          icon={Bell}
          label="Notifications"
          onClick={onNavigate}
        />

        <SidebarItem
          to="/documents"
          icon={FileText}
          label="Documents"
          onClick={onNavigate}
        />

        {user?.role ===
          "SUPER_ADMIN" && (
          <>
            <SidebarItem
              to="/organizations"
              icon={Building2}
              label="Organizations"
              onClick={
                onNavigate
              }
            />

            <SidebarItem
              to="/users"
              icon={UserCog}
              label="Users"
              onClick={
                onNavigate
              }
            />

            <SidebarItem
              to="/settings"
              icon={Settings}
              label="Settings"
              onClick={
                onNavigate
              }
            />
          </>
        )}

        {user?.role ===
          "ADMIN" && (
          <>
            <SidebarItem
              to="/users"
              icon={UserCog}
              label="Users"
              onClick={
                onNavigate
              }
            />

            <SidebarItem
              to="/settings"
              icon={Settings}
              label="Settings"
              onClick={
                onNavigate
              }
            />
          </>
        )}
      </nav>

      <div className="flex items-center gap-3 border-t p-4">
        <Avatar className="h-9 w-9 shrink-0">
          <div className="flex h-full w-full items-center justify-center bg-primary text-sm font-semibold text-primary-foreground">
            {user?.name
              ?.charAt(0)
              .toUpperCase() ||
              "U"}
          </div>
        </Avatar>

        <div className="min-w-0">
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
    </aside>
  );
}
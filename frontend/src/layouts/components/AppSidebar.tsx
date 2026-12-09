import {
  Bell,
  Bot,
  Building2,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutDashboard,
  MessageSquareText,
  PhoneCall,
  Settings,
  UserCog,
  Users,
} from "lucide-react";

import { useAuthStore } from "@/store/auth.store";
import SidebarItem from "./SidebarItem";
import UserDropdown from "./UserDropdown";

interface Props {
  mobile?: boolean;
  onNavigate?: () => void;
}

export default function AppSidebar({ mobile = false, onNavigate }: Props) {
  const user = useAuthStore((state) => state.user);

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isAdmin = user?.role === "ADMIN";
  const isCounselor = user?.role === "COUNSELOR";
  const isViewer = user?.role === "VIEWER";

  const brandTitle = isSuperAdmin
    ? "NEXORA"
    : user?.organizationName || "NEXORA";

  const brandSubtitle = isSuperAdmin ? "Platform Console" : "Admission CRM";

  return (
    <aside
      className={
        mobile
          ? "flex h-full min-h-0 w-full flex-col bg-sidebar text-sidebar-foreground"
          : "hidden h-full min-h-0 w-72 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex"
      }
    >
      <div className="flex h-[72px] items-center gap-3 border-b border-sidebar-border/80 px-5 sm:px-6">
        <div className="brand-gradient flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white shadow-[0_8px_24px_color-mix(in_oklab,var(--primary)_24%,transparent)]">
          <GraduationCap size={21} />
        </div>

        <div className="min-w-0">
          <h1 className="truncate text-lg font-semibold tracking-tight">
            {brandTitle}
          </h1>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {brandSubtitle}
          </p>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 scrollbar-thin">
        {isSuperAdmin ? (
          <>
            <div className="space-y-1">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">
                Platform
              </p>

              <SidebarItem
                to="/"
                icon={LayoutDashboard}
                label="Platform Dashboard"
                onClick={onNavigate}
              />

              <SidebarItem
                to="/organizations"
                icon={Building2}
                label="Organizations"
                onClick={onNavigate}
              />

              <SidebarItem
                to="/users"
                icon={UserCog}
                label="Platform Users"
                onClick={onNavigate}
              />
            </div>

            <div className="mt-6 space-y-1">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">
                Administration
              </p>

              <SidebarItem
                to="/settings"
                icon={Settings}
                label="Platform Settings"
                onClick={onNavigate}
              />
            </div>
          </>
        ) : (
          <>
            <div className="space-y-1">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">
                Workspace
              </p>

              <SidebarItem
                to="/"
                icon={LayoutDashboard}
                label="Dashboard"
                onClick={onNavigate}
              />

              <SidebarItem
                to="/leads"
                icon={Users}
                label={isCounselor ? "Assigned Leads" : "Leads"}
                onClick={onNavigate}
              />

              {(isAdmin || isCounselor) && (
                <SidebarItem
                  to="/followups"
                  icon={PhoneCall}
                  label={isCounselor ? "My Follow-ups" : "Follow-ups"}
                  onClick={onNavigate}
                />
              )}

              <SidebarItem
                to="/documents"
                icon={FileText}
                label="Documents"
                onClick={onNavigate}
              />

              <SidebarItem
                to="/notifications"
                icon={Bell}
                label="Notifications"
                onClick={onNavigate}
              />
            </div>

            <div className="mt-6 space-y-1">
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/80">
                {isAdmin ? "Administration" : "Account"}
              </p>

              <SidebarItem
                to="/templates"
                icon={MessageSquareText}
                label="Message Templates"
                onClick={onNavigate}
              />

              <SidebarItem
                to="/automations"
                icon={Bot}
                label="Automations"
                onClick={onNavigate}
              />

              {isAdmin && (
                <SidebarItem
                  to="/users"
                  icon={UserCog}
                  label="Users"
                  onClick={onNavigate}
                />
              )}

              {isAdmin && (
                <SidebarItem
                  to="/billing"
                  icon={CreditCard}
                  label="Billing & Plan"
                  onClick={onNavigate}
                />
              )}

              <SidebarItem
                to="/settings"
                icon={Settings}
                label="Settings"
                onClick={onNavigate}
              />
            </div>

            {isViewer && (
              <div className="mt-6 rounded-2xl border border-sidebar-border/70 bg-background/40 px-4 py-3 text-xs leading-5 text-muted-foreground">
                Read-only access
              </div>
            )}
          </>
        )}
      </div>

      <div className="border-t border-sidebar-border/80 p-3">
        <div className="rounded-2xl border border-sidebar-border/70 bg-background/45 p-1 shadow-sm backdrop-blur-sm">
          <UserDropdown />
        </div>
      </div>
    </aside>
  );
}

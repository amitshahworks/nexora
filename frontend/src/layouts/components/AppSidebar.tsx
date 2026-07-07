import {
  LayoutDashboard,
  UserCog,
  Bell,
  FileText,
  Settings,
  PhoneCall,
  GraduationCap,
  Users,
  Building2,
} from "lucide-react";

import { Avatar } from "@/components/ui/avatar";
import { useAuthStore } from "@/store/auth.store";
import SidebarItem from "./SidebarItem";

export default function AppSidebar() {
  const user = useAuthStore(
    (state) => state.user
  );

  return (
    <aside className="w-72 border-r bg-card hidden lg:flex flex-col">
      <div className="h-16 border-b flex items-center px-6 gap-3">
        <div className="h-10 w-10 rounded-xl bg-primary-foreground flex items-center justify-center">
          <GraduationCap size={20}/>
        </div>
        <div>
        <h1 className="text-2xl font-bold">
          {
            user?.organizationName || "NEXORA"
          }
        </h1>

      <p className="text-xs text-muted-foreground">
        Admission CRM
      </p>
      </div>
    </div>

      <nav className="flex-1 p-4 space-y-2">
        <SidebarItem
          to="/"
          icon={LayoutDashboard}
          label="Dashboard"
        />

        <SidebarItem
          to="/leads"
          icon={Users}
          label="Leads"
        />

        <SidebarItem
          to="/followups"
          icon={PhoneCall}
          label="Followups"
        />

        <SidebarItem
          to="/notifications"
          icon={Bell}
          label="Notifications"
        />

        <SidebarItem
          to="/documents"
          icon={FileText}
          label="Documents"
        />

        {user?.role === "SUPER_ADMIN" && (
          <>
            <SidebarItem
              to="/organizations"
              icon={Building2}
              label="Organizations"
            />

            <SidebarItem
              to="/users"
              icon={UserCog}
              label="Users"
            />

            <SidebarItem
              to="/settings"
              icon={Settings}
              label="Settings"
            />
          </>
        )}

        {user?.role === "ADMIN" && (
          <>
            <SidebarItem
              to="/users"
              icon={UserCog}
              label="Users"
            />

            <SidebarItem
              to="/settings"
              icon={Settings}
              label="Settings"
            />
          </>
        )}
      </nav>
      <div className="border-t p-4 flex items-center gap-3">
         <Avatar>
           <div className="h-full w-full flex items-center justify-center bg-primary text-primary-foreground"> 
            {user?.name?.charAt(0)}
          </div> 
        </Avatar> 
        <div> 
          <p className="font-medium text-sm"> {user?.name || "User"} </p> 
          <p className="text-xs text-muted-foreground"> {user?.role || "User"}</p>
        </div> 
      </div>
    </aside>
  );
}
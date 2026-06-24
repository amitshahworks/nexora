import { Outlet } from "react-router-dom";

import AppSidebar from "@/layouts/components/AppSidebar";
import AppNavbar from "@/layouts/components/AppNavbar";

export default function DashboardLayout() {
  return (
    <div className="flex h-screen overflow-hidden">
      <AppSidebar />

      <div className="flex-1 flex flex-col">
        <AppNavbar />

        <main className="flex-1 overflow-auto p-6 bg-muted/20">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
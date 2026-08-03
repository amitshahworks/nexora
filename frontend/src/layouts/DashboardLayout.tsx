import {
  useState,
} from "react";

import {
  Outlet,
} from "react-router-dom";

import {
  Sheet,
  SheetContent,
} from "@/components/ui/sheet";

import AppNavbar
  from "@/layouts/components/AppNavbar";

import AppSidebar
  from "@/layouts/components/AppSidebar";

export default function DashboardLayout() {
  const [
    mobileSidebarOpen,
    setMobileSidebarOpen,
  ] = useState(false);

  return (
    <div className="h-screen overflow-hidden bg-background">
      <div className="flex h-full overflow-hidden">
        <AppSidebar />

        <Sheet
          open={
            mobileSidebarOpen
          }
          onOpenChange={
            setMobileSidebarOpen
          }
        >
          <SheetContent
            side="left"
            className="h-full w-[280px] border-r border-sidebar-border bg-sidebar p-0 sm:w-72"
          >
            <AppSidebar
              mobile
              onNavigate={() =>
                setMobileSidebarOpen(
                  false
                )
              }
            />
          </SheetContent>
        </Sheet>

        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <AppNavbar
            onOpenSidebar={() =>
              setMobileSidebarOpen(
                true
              )
            }
          />

          <main className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
            <div className="pointer-events-none absolute inset-0 -z-10 opacity-70">
              <div className="absolute left-0 top-0 h-72 w-72 rounded-full bg-primary/5 blur-3xl" />

              <div className="absolute right-0 top-20 h-80 w-80 rounded-full bg-cyan-500/5 blur-3xl" />
            </div>

            <div className="page-shell px-4 py-5 sm:px-5 sm:py-6 lg:px-7 lg:py-7 xl:px-8">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
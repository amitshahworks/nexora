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
    <div className="flex min-h-screen bg-muted/20">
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
          className="w-72 p-0"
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

      <div className="flex min-w-0 flex-1 flex-col">
        <AppNavbar
          onOpenSidebar={() =>
            setMobileSidebarOpen(
              true
            )
          }
        />

        <main className="flex-1 overflow-x-hidden p-4 sm:p-5 lg:p-6">
          <div className="mx-auto w-full max-w-[1600px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
import {
  useState,
} from "react";

import {
  AlertTriangle,
} from "lucide-react";

import {
  Link,
  Outlet,
} from "react-router-dom";

import {
  useCurrentSubscription,
} from "@/features/subscription/hooks/useSubscription";
import {
  useAuthStore,
} from "@/store/auth.store";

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

  const role = useAuthStore((state) => state.user?.role);
  const { data: subscription } = useCurrentSubscription();
  const topAlert = subscription?.notifications?.[0];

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
              {topAlert && (
                <div
                  className={
                    topAlert.severity === "error"
                      ? "mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm"
                      : "mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm"
                  }
                >
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle
                      size={16}
                      className={
                        topAlert.severity === "error"
                          ? "shrink-0 text-destructive"
                          : "shrink-0 text-amber-600"
                      }
                    />
                    <span>
                      <strong>{topAlert.title}:</strong> {topAlert.message}
                    </span>
                  </div>
                  <Link
                    to={role === "ADMIN" ? "/billing" : "/pricing"}
                    className="font-semibold text-primary hover:underline"
                  >
                    {role === "ADMIN" ? "Manage Billing" : "View Plans"}
                  </Link>
                </div>
              )}
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
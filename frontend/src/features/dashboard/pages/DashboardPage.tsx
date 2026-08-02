import {
  useAuthStore,
} from "@/store/auth.store";

import OrganizationDashboard
  from "./OrganizationDashboard";

import SuperAdminDashboard
  from "./SuperAdminDashboard";

export default function DashboardPage() {
  const user =
    useAuthStore(
      (state) => state.user
    );

  if (
    user?.role ===
    "SUPER_ADMIN"
  ) {
    return (
      <SuperAdminDashboard />
    );
  }

  return (
    <OrganizationDashboard />
  );
}
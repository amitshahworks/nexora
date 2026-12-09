import { useState } from "react";
import PageHeader from "@/components/common/PageHeader";
import { useAuthStore } from "@/store/auth.store";
import { useCurrentSubscription } from "@/features/subscription/hooks/useSubscription";
import SubscriptionUpgradeBanner from "@/features/subscription/components/SubscriptionUpgradeBanner";
import AddUserDialog from "../components/AddUserDialog";
import UserTable from "../components/UserTable";
import type { UserRole } from "../types/user.types";

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState<UserRole | "">("");
  const [page, setPage] = useState(1);

  const user = useAuthStore((state) => state.user);
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const { data: subscription } = useCurrentSubscription();
  const atUserLimit =
    !isSuperAdmin &&
    subscription?.maxActiveUsers !== null &&
    subscription !== undefined &&
    subscription.usage.activeUsersCount >= subscription.maxActiveUsers;

  const title = isSuperAdmin ? "Platform Users" : "Organization Users";
  const description = isSuperAdmin
    ? "Review users across the NEXORA platform. New organization admins are created from Organizations."
    : "Manage counselors and viewers in your organization.";

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader title={title} description={description} />

        {!isSuperAdmin && (
          <div className="w-full sm:w-auto">
            <AddUserDialog />
          </div>
        )}
      </div>

      {atUserLimit && subscription && (
        <SubscriptionUpgradeBanner
          title="Team Member Quota Reached"
          description={`Your ${subscription.effectivePlan} plan allows ${subscription.maxActiveUsers} active team member(s) (${subscription.usage.activeUsersCount} currently active). Upgrade to invite more counselors or viewers.`}
        />
      )}

      <UserTable
        search={search}
        setSearch={setSearch}
        role={role}
        setRole={setRole}
        page={page}
        setPage={setPage}
      />
    </div>
  );
}

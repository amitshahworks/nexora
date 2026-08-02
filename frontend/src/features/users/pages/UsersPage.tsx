import {
  useState,
} from "react";

import PageHeader
  from "@/components/common/PageHeader";

import {
  useAuthStore,
} from "@/store/auth.store";

import AddUserDialog
  from "../components/AddUserDialog";

import UserTable
  from "../components/UserTable";

import type {
  UserRole,
} from "../types/user.types";

export default function UsersPage() {
  const [
    search,
    setSearch,
  ] = useState("");

  const [
    role,
    setRole,
  ] = useState<
    UserRole | ""
  >("");

  const [
    page,
    setPage,
  ] = useState(1);

  const user =
    useAuthStore(
      (state) => state.user
    );

  const isSuperAdmin =
    user?.role ===
    "SUPER_ADMIN";

  const title =
    isSuperAdmin
      ? "Platform Users"
      : "Organization Users";

  const description =
    isSuperAdmin
      ? "Review users across the NEXORA platform."
      : "Manage admins, counselors, and viewers in your organization.";

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title={title}
          description={
            description
          }
        />

        <div className="w-full sm:w-auto">
          <AddUserDialog />
        </div>
      </div>

      <UserTable
        search={search}
        setSearch={
          setSearch
        }
        role={role}
        setRole={setRole}
        page={page}
        setPage={setPage}
      />
    </div>
  );
}
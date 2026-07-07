import {
  useState,
} from "react";

import PageHeader from "@/components/common/PageHeader";

import AddUserDialog from "../components/AddUserDialog";
import UserTable from "../components/UserTable";

import type {
  UserRole,
} from "../types/user.types";

export default function UsersPage() {
  const [search, setSearch] =
    useState("");

  const [role, setRole] =
    useState<UserRole | "">("");

  const [page, setPage] =
    useState(1);

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Users"
          description="Manage counselors and viewers"
        />

        <AddUserDialog />
      </div>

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
import {
  useState,
} from "react";

import PageHeader from "@/components/common/PageHeader";

import AddOrganizationDialog from "../components/AddOrganizationDialog";
import OrganizationFilters from "../components/OrganizationFilters";
import OrganizationTable from "../components/OrganizationTable";

import type {
  Plan,
} from "../types/organization.types";

export default function OrganizationsPage() {
  const [search, setSearch] =
    useState("");

  const [plan, setPlan] =
    useState<Plan | "">("");

  const [isActive, setIsActive] =
    useState("");

  const [page, setPage] =
    useState(1);

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="Organizations"
          description="Manage customer organizations and subscription plans"
        />

        <AddOrganizationDialog />
      </div>

      <OrganizationFilters
        search={search}
        setSearch={setSearch}
        plan={plan}
        setPlan={setPlan}
        isActive={isActive}
        setIsActive={setIsActive}
        setPage={setPage}
      />

      <OrganizationTable
        search={search}
        plan={plan}
        isActive={isActive}
        page={page}
        setPage={setPage}
      />
    </div>
  );
}
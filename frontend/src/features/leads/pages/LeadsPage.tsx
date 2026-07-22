import {
  useState,
} from "react";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import AddLeadDialog
  from "../components/AddLeadDialog";

import LeadFilters
  from "../components/LeadFilters";

import LeadTable
  from "../components/LeadTable";

import type {
  LeadStage,
  LeadStatus,
} from "../types/lead.types";

export default function LeadsPage() {
  const [search, setSearch] =
    useState("");

  const [status, setStatus] =
    useState<LeadStatus | "">("");

  const [stage, setStage] =
    useState<LeadStage | "">("");

  const [page, setPage] =
    useState(1);

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Leads
          </h1>

          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Manage all admissions leads.
          </p>
        </div>

        <div className="w-full sm:w-auto">
          <AddLeadDialog />
        </div>
      </div>

      <LeadFilters
        search={search}
        setSearch={setSearch}
        status={status}
        setStatus={setStatus}
        stage={stage}
        setStage={setStage}
        setPage={setPage}
      />

      <Card className="overflow-hidden">
        <CardContent className="p-0">
          <LeadTable
            search={search}
            status={status}
            stage={stage}
            page={page}
            setPage={setPage}
          />
        </CardContent>
      </Card>
    </div>
  );
}
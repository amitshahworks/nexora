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
    <div className="space-y-6 p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">
            Leads
          </h1>

          <p className="text-muted-foreground">
            Manage all admissions leads.
          </p>
        </div>

        <AddLeadDialog />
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

      <Card>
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
import {
  Card,
  CardContent,
} from "@/components/ui/card";

import AddLeadDialog from "../components/AddLeadDialog";
import LeadFilters from "../components/LeadFilters";
import LeadTable from "../components/LeadTable";

export default function LeadsPage() {
  return (
    <div className="space-y-6 p-6">
      {/* Header */}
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

      {/* Filters */}
      <LeadFilters />

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <LeadTable />
        </CardContent>
      </Card>
    </div>
  );
}
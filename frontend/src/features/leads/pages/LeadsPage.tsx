import { useState } from "react";
import { Download } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useAuthStore } from "@/store/auth.store";
import { getApiErrorMessage } from "@/utils/apiError";
import {
  hasSubscriptionFeature,
  useCurrentSubscription,
} from "@/features/subscription/hooks/useSubscription";
import SubscriptionUpgradeBanner from "@/features/subscription/components/SubscriptionUpgradeBanner";
import { exportLeadsCsv, getLeadPipeline } from "../api/importExportLeads";
import AddLeadDialog from "../components/AddLeadDialog";
import ImportLeadsDialog from "../components/ImportLeadsDialog";
import LeadFilters from "../components/LeadFilters";
import LeadTable from "../components/LeadTable";
import type { LeadStage, LeadStatus } from "../types/lead.types";

export default function LeadsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") ?? "";

  const [status, setStatus] = useState<LeadStatus | "">("");
  const [stage, setStage] = useState<LeadStage | "">("");
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);

  const user = useAuthStore((state) => state.user);
  const isAdmin = user?.role === "ADMIN";
  const canCreateLead = user?.role === "ADMIN" || user?.role === "COUNSELOR";
  const { data: subscription } = useCurrentSubscription();
  const csvEnabled = hasSubscriptionFeature(subscription, "CSV_IMPORT_EXPORT");
  const atLeadLimit =
    subscription?.maxLeads !== null &&
    subscription !== undefined &&
    subscription.usage.leadsCount >= subscription.maxLeads;

  function handleSearchChange(value: string) {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set("search", value);
        else next.delete("search");
        return next;
      },
      { replace: true }
    );
  }

  const { data: pipeline = [] } = useQuery({
    queryKey: ["lead-pipeline"],
    queryFn: getLeadPipeline,
  });

  async function handleExportCsv() {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await exportLeadsCsv();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "leads.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success("Leads exported");
    } catch (error) {
      toast.error(getApiErrorMessage(error, "Failed to export leads"));
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Leads
          </h1>
          <p className="mt-1 text-sm text-muted-foreground sm:text-base">
            Manage admissions leads and pipeline stages.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {isAdmin && (
            <>
              <ImportLeadsDialog />
              <Button
                type="button"
                variant="outline"
                className="w-full sm:w-auto"
                disabled={exporting}
                onClick={handleExportCsv}
              >
                <Download size={16} className="mr-2" />
                {exporting ? "Exporting..." : "Export CSV"}
              </Button>
            </>
          )}
          {canCreateLead && <AddLeadDialog />}
        </div>
      </div>

      {atLeadLimit && subscription && (
        <SubscriptionUpgradeBanner
          compact
          title="Lead Quota Reached"
          description={`You have ${subscription.usage.leadsCount} leads on the ${subscription.effectivePlan} plan (limit: ${subscription.maxLeads}). Existing leads remain accessible; upgrade to add new leads.`}
        />
      )}

      {!atLeadLimit && !csvEnabled && isAdmin && (
        <SubscriptionUpgradeBanner
          compact
          title="CSV Import & Export Requires PRO"
          description="Upgrade to PRO or ENTERPRISE to bulk-import and export CSV lead lists."
        />
      )}

      {pipeline.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {pipeline.map((item) => (
            <button
              key={item.stage}
              type="button"
              onClick={() => {
                setStage((current) =>
                  current === item.stage ? "" : item.stage
                );
                setPage(1);
              }}
              className="focus:outline-none"
            >
              <Badge
                variant={stage === item.stage ? "default" : "secondary"}
                className="cursor-pointer px-3 py-1 text-xs"
              >
                {item.stage.replace(/_/g, " ")}: {item.count}
              </Badge>
            </button>
          ))}
        </div>
      )}

      <LeadFilters
        search={search}
        setSearch={handleSearchChange}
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

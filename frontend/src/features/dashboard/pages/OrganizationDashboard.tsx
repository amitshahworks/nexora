import {
  AlertTriangle,
  PhoneCall,
  TrendingUp,
  UserPlus,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useAuthStore } from "@/store/auth.store";
import {
  hasSubscriptionFeature,
  useCurrentSubscription,
} from "@/features/subscription/hooks/useSubscription";
import SubscriptionUpgradeBanner from "@/features/subscription/components/SubscriptionUpgradeBanner";
import StatCard from "../components/StatCard";
import LeadChart from "../components/LeadChart";
import RecentLeads from "../components/RecentLeads";
import UpcomingFollowups from "../components/UpcomingFollowups";
import { useDashboard } from "../hooks/useDashboard";
import { useSources } from "../hooks/useSources";
import { usePipeline } from "../hooks/usePipeline";
import { useCounselors } from "../hooks/useCounselors";
import { useOverdueFollowups } from "../hooks/useOverdueFollowups";
import type { DashboardFollowUp } from "../types/dashboard.types";

interface SourceStat {
  source: string;
  count: number;
}

interface PipelineStat {
  stage: string;
  count: number;
}

interface CounselorStat {
  id: string;
  name: string;
  assigned: number;
  qualified: number;
  admissions: number;
}

export default function OrganizationDashboard() {
  const { data: subscription } = useCurrentSubscription();
  const hasAdvancedAnalytics = hasSubscriptionFeature(
    subscription,
    "ADVANCED_ANALYTICS"
  );

  const { data, isLoading, isError } = useDashboard();
  const { data: sources = [] } = useSources(hasAdvancedAnalytics);
  const { data: pipeline = [] } = usePipeline();
  const { data: counselors = [] } = useCounselors(hasAdvancedAnalytics);
  const { data: overdueFollowups = [] } = useOverdueFollowups();

  const user = useAuthStore((state) => state.user);

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        Loading dashboard...
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex h-full items-center justify-center text-destructive">
        Failed to load dashboard
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Welcome back, {user?.name}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Leads"
          value={String(data.totalLeads ?? 0)}
          icon={Users}
        />
        <StatCard
          title="New Leads"
          value={String(data.newLeads ?? 0)}
          icon={UserPlus}
        />
        <StatCard
          title="Pending Followups"
          value={String(data.pendingFollowUps ?? 0)}
          icon={PhoneCall}
        />
        <StatCard
          title="Conversion Rate"
          value={`${data.conversionRate ?? 0}%`}
          icon={TrendingUp}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <LeadChart data={data.monthlyTrend ?? []} />
        </div>
        <UpcomingFollowups followups={data.upcomingFollowups ?? []} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6">
          <h3 className="mb-4 font-semibold">Pipeline Stages</h3>
          {(pipeline as PipelineStat[]).length === 0 ? (
            <p className="text-sm text-muted-foreground">No pipeline data.</p>
          ) : (
            <div className="space-y-3">
              {(pipeline as PipelineStat[]).map((item) => (
                <div
                  key={item.stage}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-muted-foreground">
                    {item.stage.replace(/_/g, " ")}
                  </span>
                  <Badge variant="secondary">{item.count}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <h3 className="mb-4 font-semibold">Lead Sources</h3>
          {!hasAdvancedAnalytics ? (
            <SubscriptionUpgradeBanner
              compact
              title="Advanced Analytics Locked"
              description="Lead source attribution requires a PRO or ENTERPRISE plan."
            />
          ) : (sources as SourceStat[]).length === 0 ? (
            <p className="text-sm text-muted-foreground">No source data.</p>
          ) : (
            <div className="space-y-3">
              {(sources as SourceStat[]).map((item) => (
                <div
                  key={item.source}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="truncate text-muted-foreground">
                    {item.source}
                  </span>
                  <Badge variant="outline">{item.count}</Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={16} className="text-destructive" />
              Overdue Follow-ups
            </h3>
            <Badge variant="destructive">
              {(overdueFollowups as DashboardFollowUp[]).length}
            </Badge>
          </div>
          {(overdueFollowups as DashboardFollowUp[]).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No overdue follow-ups.
            </p>
          ) : (
            <div className="space-y-2.5">
              {(overdueFollowups as DashboardFollowUp[])
                .slice(0, 5)
                .map((item) => (
                  <Link
                    key={item.id}
                    to={`/leads/${item.lead.id}`}
                    className="block rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm transition-colors hover:bg-destructive/10"
                  >
                    <p className="font-medium">{item.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {item.lead.name} · Due{" "}
                      {new Date(item.dueDate).toLocaleDateString()}
                    </p>
                  </Link>
                ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <RecentLeads leads={data.recentLeads ?? []} />

        <Card className="p-6">
          <h3 className="mb-4 font-semibold">Counselor Performance</h3>
          {!hasAdvancedAnalytics ? (
            <SubscriptionUpgradeBanner
              compact
              title="Counselor Analytics Locked"
              description="Counselor conversion metrics require a PRO or ENTERPRISE plan."
            />
          ) : (counselors as CounselorStat[]).length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No counselor metrics available.
            </p>
          ) : (
            <div className="space-y-3">
              {(counselors as CounselorStat[]).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-lg border p-3 text-sm"
                >
                  <span className="font-medium">{c.name}</span>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground">
                    <span>Assigned: {c.assigned}</span>
                    <span>Qualified: {c.qualified}</span>
                    <span className="font-semibold text-foreground">
                      Admissions: {c.admissions}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
